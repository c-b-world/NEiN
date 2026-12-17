// Binary Android assets (launcher icons, splash screens, Gradle wrapper)
// stored as base64 and materialized by scripts/generate-icons.mjs,
// because this repository is updated through a text-only API that
// corrupts binary uploads. Do not edit by hand.
import part1 from './android-assets-data-1.mjs';
import part2 from './android-assets-data-2.mjs';
import part3 from './android-assets-data-3.mjs';
import part4 from './android-assets-data-4.mjs';

const byIndex = Object.assign({}, part1, part2, part3, part4);
export const payloads = Object.keys(byIndex).sort((a, b) => a - b).map((k) => byIndex[k]);
export const files = {
  "android/app/src/main/res/mipmap-mdpi/ic_launcher.png": 0,
  "android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png": 0,
  "android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.png": 1,
  "android/app/src/main/res/mipmap-hdpi/ic_launcher.png": 2,
  "android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png": 2,
  "android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.png": 3,
  "android/app/src/main/res/mipmap-xhdpi/ic_launcher.png": 4,
  "android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png": 4,
  "android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.png": 5,
  "android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png": 6,
  "android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png": 6,
  "android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.png": 7,
  "android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png": 8,
  "android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png": 8,
  "android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png": 9,
  "android/app/src/main/res/drawable-port-xxxhdpi/splash.png": 10,
  "android/app/src/main/res/drawable-land-xxxhdpi/splash.png": 11,
  "android/gradle/wrapper/gradle-wrapper.jar": 12
};
