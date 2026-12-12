import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SPEECH_PRIORITY,
  type SpeechQueueTask,
  enqueueSpeechTask,
  shouldPreemptCurrent,
} from './speechQueue';

function makeTask(partial: Partial<SpeechQueueTask> & Pick<SpeechQueueTask, 'id' | 'category'>): SpeechQueueTask {
  return {
    priority: SPEECH_PRIORITY[partial.category],
    text: 'sample',
    lang: 'ja',
    rate: 1.0,
    pitch: 1.0,
    volume: 1.0,
    voiceURI: '',
    repeatCount: 1,
    isTest: partial.category === 'test',
    createdAt: 1000,
    ...partial,
  };
}

test('shouldPreemptCurrent interrupts lower-priority or test speech when real emergency arrives', () => {
  const quakeTask = makeTask({ id: 'q1', category: 'quake' });
  const eewTask = makeTask({ id: 'e1', category: 'eew' });
  const testTask = makeTask({ id: 't1', category: 'test', isTest: true });
  const manualTask = makeTask({ id: 'm1', category: 'manual', isTest: false });

  assert.equal(shouldPreemptCurrent(quakeTask, eewTask), true);
  assert.equal(shouldPreemptCurrent(eewTask, quakeTask), false);
  assert.equal(shouldPreemptCurrent(testTask, manualTask), true);
  assert.equal(shouldPreemptCurrent(eewTask, makeTask({ id: 'e2', category: 'eew' })), true);
});

test('enqueueSpeechTask orders queue by descending priority then FIFO and deduplicates IDs', () => {
  let queue: SpeechQueueTask[] = [];
  queue = enqueueSpeechTask(queue, makeTask({ id: 'm1', category: 'manual', createdAt: 100 }));
  queue = enqueueSpeechTask(queue, makeTask({ id: 'q1', category: 'quake', createdAt: 200 }));
  queue = enqueueSpeechTask(queue, makeTask({ id: 'e1', category: 'eew', createdAt: 300 }));
  queue = enqueueSpeechTask(queue, makeTask({ id: 'q1', category: 'quake', createdAt: 400, text: 'updated' }));

  assert.deepEqual(
    queue.map((t) => t.id),
    ['e1', 'q1', 'm1'],
  );
  assert.equal(queue[1].text, 'updated');
});
