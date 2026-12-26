import { Check, ClipboardCopy, FileText, RefreshCw, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JAPAN_WEATHER_OFFICES, getWeatherOfficeByCode } from '../../data/japanWeatherRegions';
import type {
  JmaXmlBulletin,
  TyphoonActiveInfo,
  VolcanoLocationEntry,
} from '../../types/disaster';
import type { JmaWarningBundle } from '../../types/weather';
import { copyTextToClipboard } from '../../utils/clipboard';
import {
  DISASTER_TEMPLATE_GENRES,
  type DisasterTemplateGenreId,
  type GeneratedDisasterTemplate,
  buildManualTemplate,
  buildTemplatesFromBulletins,
  buildTemplatesFromTyphoons,
  buildTemplatesFromVolcanoes,
  buildTemplatesFromWarnings,
  genreLabel,
  mergeGeneratedTemplates,
} from '../../utils/disasterTemplates';
import type { AppLanguage } from '../../utils/i18n';
import { fetchOfficeWeatherDetail } from '../../utils/weatherApi';
import { formatJstTimestamp } from '../../utils/weatherParser';

interface DisasterTemplateViewProps {
  lang: AppLanguage;
  xmlBulletins: JmaXmlBulletin[];
  typhoons: TyphoonActiveInfo[];
  volcanoes: VolcanoLocationEntry[];
  activeOfficeCode: string;
  onSelectOfficeCode: (code: string) => void;
  onRefresh: () => void;
}

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    office: string;
    includeAdvisories: string;
    refresh: string;
    autoHeading: string;
    autoEmpty: string;
    loading: string;
    loadError: string;
    manualHeading: string;
    manualNote: string;
    copy: string;
    copied: string;
    reset: string;
    autoFilled: string;
    all: string;
    blankHint: string;
  }
> = {
  ja: {
    title: '災害情報テンプレ（自動埋め込み）',
    subtitle:
      '地震・津波以外の災害情報を、種類ごとのテンプレに自動で埋め込みます。＿＿の部分だけ手で足して、そのままLINEなどに貼れます。',
    office: '対象の都道府県（警報）',
    includeAdvisories: '注意報も含める（既定は警報以上）',
    refresh: '最新に更新',
    autoHeading: 'いま発表中の情報から自動作成',
    autoEmpty:
      'この都道府県の警報以上・対象電文は、いまのところありません。下の空テンプレからも作れます。',
    loading: '警報データを読み込んでいます…',
    loadError:
      '警報データの取得に失敗しました。「警報なし」とは断定できません。時間をおいて更新してください。',
    manualHeading: '種類ごとの空テンプレ',
    manualNote: '発表がなくても使えます。日時は自動で入ります。',
    copy: 'コピー',
    copied: 'コピーしました',
    reset: '自動生成に戻す',
    autoFilled: '自動で入った項目',
    all: 'すべて',
    blankHint: '＿＿が残っている場合は、送る前に埋めるか消してください。',
  },
  en: {
    title: 'Disaster Templates (auto-filled)',
    subtitle:
      'Share-ready texts for disasters other than earthquakes/tsunami, auto-filled from live JMA data. Fill in the ＿＿ blanks and paste anywhere.',
    office: 'Prefecture (warnings)',
    includeAdvisories: 'Include advisories (default: warnings and above)',
    refresh: 'Refresh',
    autoHeading: 'Auto-generated from current bulletins',
    autoEmpty: 'No warnings or matching bulletins right now. Blank templates are below.',
    loading: 'Loading warning data…',
    loadError: 'Could not load warning data. This does not mean there are no warnings.',
    manualHeading: 'Blank templates by genre',
    manualNote: 'Usable anytime. Date/time is filled automatically.',
    copy: 'Copy',
    copied: 'Copied',
    reset: 'Reset to generated',
    autoFilled: 'Auto-filled',
    all: 'All',
    blankHint: 'Fill in or delete any remaining ＿＿ before sending.',
  },
  zh: {
    title: '灾害信息模板（自动填充）',
    subtitle: '地震・海啸以外的灾害信息，按种类自动填充到模板中。补上＿＿即可直接粘贴发送。',
    office: '对象都道府县（警报）',
    includeAdvisories: '包含注意报（默认仅警报以上）',
    refresh: '刷新',
    autoHeading: '根据当前发布信息自动生成',
    autoEmpty: '目前没有警报以上的信息。下面有空白模板可用。',
    loading: '正在加载警报数据…',
    loadError: '警报数据获取失败，不能断定没有警报。',
    manualHeading: '按种类的空白模板',
    manualNote: '随时可用，日期时间自动填充。',
    copy: '复制',
    copied: '已复制',
    reset: '恢复自动生成',
    autoFilled: '自动填充项',
    all: '全部',
    blankHint: '发送前请填写或删除剩余的＿＿。',
  },
  ko: {
    title: '재해 정보 템플릿 (자동 입력)',
    subtitle:
      '지진・쓰나미 이외의 재해 정보를 종류별 템플릿에 자동으로 채웁니다. ＿＿ 부분만 채워 그대로 붙여넣으세요.',
    office: '대상 도도부현 (경보)',
    includeAdvisories: '주의보 포함 (기본: 경보 이상)',
    refresh: '새로고침',
    autoHeading: '현재 발표 정보로 자동 생성',
    autoEmpty: '현재 경보 이상의 정보가 없습니다. 아래 빈 템플릿을 사용하세요.',
    loading: '경보 데이터를 불러오는 중…',
    loadError: '경보 데이터를 가져오지 못했습니다. 경보가 없다고 단정할 수 없습니다.',
    manualHeading: '종류별 빈 템플릿',
    manualNote: '언제든 사용 가능. 날짜・시간은 자동 입력됩니다.',
    copy: '복사',
    copied: '복사됨',
    reset: '자동 생성으로 되돌리기',
    autoFilled: '자동 입력 항목',
    all: '전체',
    blankHint: '보내기 전에 남은 ＿＿를 채우거나 지우세요.',
  },
};

function TemplateCard({
  template,
  editedText,
  onEdit,
  onReset,
  copy,
}: {
  template: GeneratedDisasterTemplate;
  editedText: string | undefined;
  onEdit: (id: string, text: string) => void;
  onReset: (id: string) => void;
  copy: (typeof COPY)['ja'];
}) {
  const [copied, setCopied] = useState(false);
  const text = editedText ?? template.text;
  const hasBlanks = text.includes('＿＿');
  return (
    <article className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-[var(--nein-accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--nein-accent-text)]">
          {genreLabel(template.genreId)}
        </span>
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
          {template.title}
        </h3>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {template.source}
          {template.updatedAt ? `／${formatJstTimestamp(template.updatedAt)}` : ''}
        </span>
      </div>
      {template.autoFilled.length > 0 && (
        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          {copy.autoFilled}：{template.autoFilled.join('・')}
        </p>
      )}
      <textarea
        aria-label={template.title}
        value={text}
        onChange={(e) => onEdit(template.id, e.target.value)}
        rows={Math.min(24, Math.max(10, text.split('\n').length + 1))}
        className="mt-2 w-full resize-y rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3 font-mono text-[13px] leading-relaxed text-slate-800 dark:text-slate-100"
      />
      {hasBlanks && (
        <p className="mt-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
          {copy.blankHint}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            void copyTextToClipboard(text).then((ok) => {
              if (ok) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              }
            });
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nein-accent)] bg-[var(--nein-accent)] px-3 py-1.5 text-xs font-bold text-[var(--nein-accent-contrast)] cursor-pointer"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {copied ? copy.copied : copy.copy}
        </button>
        {editedText !== undefined && editedText !== template.text && (
          <button
            type="button"
            onClick={() => onReset(template.id)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nein-border)] bg-[var(--nein-surface)] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.reset}
          </button>
        )}
      </div>
    </article>
  );
}

export function DisasterTemplateView({
  lang,
  xmlBulletins,
  typhoons,
  volcanoes,
  activeOfficeCode,
  onSelectOfficeCode,
  onRefresh,
}: DisasterTemplateViewProps) {
  const copy = COPY[lang];
  const office = getWeatherOfficeByCode(activeOfficeCode);
  const [warning, setWarning] = useState<JmaWarningBundle | null>(null);
  const [warningState, setWarningState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [includeAdvisories, setIncludeAdvisories] = useState(false);
  const [genreFilter, setGenreFilter] = useState<DisasterTemplateGenreId | 'all'>('all');
  const [manualGenre, setManualGenre] = useState<DisasterTemplateGenreId>('heavy_snow');
  const [edits, setEdits] = useState<Record<string, string>>({});
  const requestRef = useRef(0);

  const loadWarning = useCallback(
    async (forceRefresh: boolean) => {
      const requestId = ++requestRef.current;
      setWarningState('loading');
      try {
        const detail = await fetchOfficeWeatherDetail(office, undefined, forceRefresh);
        if (requestRef.current !== requestId) return;
        setWarning(detail.warning);
        setWarningState(detail.warning.meta.status === 'error' ? 'error' : 'ok');
      } catch {
        if (requestRef.current !== requestId) return;
        setWarning(null);
        setWarningState('error');
      }
    },
    [office],
  );

  useEffect(() => {
    void loadWarning(false);
  }, [loadWarning]);

  const autoTemplates = useMemo(() => {
    const now = new Date();
    return mergeGeneratedTemplates([
      warning
        ? buildTemplatesFromWarnings({ office, warning, includeAdvisories, now })
        : [],
      buildTemplatesFromBulletins(xmlBulletins, now),
      buildTemplatesFromTyphoons(typhoons, now),
      buildTemplatesFromVolcanoes(volcanoes, now),
    ]);
  }, [office, warning, includeAdvisories, xmlBulletins, typhoons, volcanoes]);

  const visibleAuto =
    genreFilter === 'all'
      ? autoTemplates
      : autoTemplates.filter((t) => t.genreId === genreFilter);

  const manualTemplate = useMemo(
    () => buildManualTemplate(manualGenre, new Date()),
    [manualGenre],
  );

  const handleEdit = useCallback((id: string, text: string) => {
    setEdits((prev) => ({ ...prev, [id]: text }));
  }, []);
  const handleReset = useCallback((id: string) => {
    setEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  return (
    <div className="flex flex-col gap-5" data-testid="disaster-template-view">
      <section className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[var(--nein-accent-text)]" aria-hidden="true" />
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {copy.title}
              </h1>
            </div>
            <p className="mt-0.5 max-w-3xl text-xs text-slate-600 dark:text-slate-400">
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onRefresh();
              void loadWarning(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.refresh}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
            {copy.office}
            <select
              value={office.officeCode}
              onChange={(e) => onSelectOfficeCode(e.target.value)}
              className="rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] px-2.5 py-2 text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              {JAPAN_WEATHER_OFFICES.map((o) => (
                <option key={o.officeCode} value={o.officeCode}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 pb-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={includeAdvisories}
              onChange={(e) => setIncludeAdvisories(e.target.checked)}
              className="h-4 w-4"
            />
            {copy.includeAdvisories}
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={copy.all}>
          <button
            type="button"
            onClick={() => setGenreFilter('all')}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
              genreFilter === 'all'
                ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-200'
            }`}
          >
            {copy.all}（{autoTemplates.length}）
          </button>
          {DISASTER_TEMPLATE_GENRES.map((genre) => {
            const count = autoTemplates.filter((t) => t.genreId === genre.id).length;
            return (
              <button
                key={genre.id}
                type="button"
                onClick={() => setGenreFilter(genre.id)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  genreFilter === genre.id
                    ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                    : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-200'
                } ${count === 0 ? 'opacity-50' : ''}`}
              >
                {genre.label}
                {count > 0 ? `（${count}）` : ''}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-label={copy.autoHeading} className="flex flex-col gap-3">
        <h2 className="text-sm font-extrabold tracking-wide text-slate-800 dark:text-slate-100">
          {copy.autoHeading}
        </h2>
        {warningState === 'loading' && (
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {copy.loading}
          </p>
        )}
        {warningState === 'error' && (
          <p className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-xs font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            {copy.loadError}
          </p>
        )}
        {visibleAuto.length === 0 && warningState !== 'loading' ? (
          <p className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 text-sm text-slate-600 dark:text-slate-300">
            {copy.autoEmpty}
          </p>
        ) : (
          visibleAuto.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              editedText={edits[template.id]}
              onEdit={handleEdit}
              onReset={handleReset}
              copy={copy}
            />
          ))
        )}
      </section>

      <section aria-label={copy.manualHeading} className="flex flex-col gap-3">
        <div>
          <h2 className="text-sm font-extrabold tracking-wide text-slate-800 dark:text-slate-100">
            {copy.manualHeading}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{copy.manualNote}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DISASTER_TEMPLATE_GENRES.map((genre) => (
            <button
              key={genre.id}
              type="button"
              onClick={() => setManualGenre(genre.id)}
              title={genre.autoSource}
              className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                manualGenre === genre.id
                  ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                  : 'border-[var(--nein-border)] bg-[var(--nein-surface)] text-slate-700 dark:text-slate-200'
              }`}
            >
              {genre.label}
            </button>
          ))}
        </div>
        <TemplateCard
          template={manualTemplate}
          editedText={edits[manualTemplate.id]}
          onEdit={handleEdit}
          onReset={handleReset}
          copy={copy}
        />
      </section>
    </div>
  );
}
