import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcRes = path.join(root, 'public', 'android-assets', 'res');
const androidDir = path.join(root, 'android');
const destRes = path.join(androidDir, 'app', 'src', 'main', 'res');

if (!fs.existsSync(androidDir)) {
  console.log('[android-assets] No android/ folder found yet — run "npx cap add android" first.');
  process.exit(0);
}

if (!fs.existsSync(srcRes)) {
  console.error('[android-assets] Missing source directory:', srcRes);
  process.exit(1);
}

// 1. Remove any generic Capacitor splash PNGs/dirs and default vector launcher icons
if (fs.existsSync(destRes)) {
  const legacyVectors = [
    path.join(destRes, 'drawable', 'ic_launcher_background.xml'),
    path.join(destRes, 'drawable-v24', 'ic_launcher_foreground.xml'),
  ];
  for (const file of legacyVectors) {
    if (fs.existsSync(file)) fs.rmSync(file, { force: true });
  }
  const drawableV24 = path.join(destRes, 'drawable-v24');
  if (fs.existsSync(drawableV24) && fs.readdirSync(drawableV24).length === 0) {
    fs.rmdirSync(drawableV24);
  }

  for (const entry of fs.readdirSync(destRes, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (entry.name === 'drawable') {
      const dirPath = path.join(destRes, entry.name);
      for (const file of fs.readdirSync(dirPath)) {
        if (file === 'splash.png' || file === 'splash.xml') {
          fs.rmSync(path.join(dirPath, file), { force: true });
        }
      }
    } else if (entry.name.startsWith('drawable-port') || entry.name.startsWith('drawable-land')) {
      const dirPath = path.join(destRes, entry.name);
      for (const file of fs.readdirSync(dirPath)) {
        if (file === 'splash.png' || file === 'splash.xml') {
          fs.rmSync(path.join(dirPath, file), { force: true });
        }
      }
      if (fs.readdirSync(dirPath).length === 0) {
        fs.rmdirSync(dirPath);
      }
    }
  }
}

// 2. Copy all official ChrystMaze mipmaps, adaptive icons, background color & splash screens
fs.cpSync(srcRes, destRes, { recursive: true, force: true });

// Remove raw non-qualified drawable-port / drawable-land copies (we write -nodpi below)
for (const rawDir of ['drawable-port', 'drawable-land']) {
  const p = path.join(destRes, rawDir);
  if (fs.existsSync(p)) {
    fs.rmSync(p, { recursive: true, force: true });
  }
}

// 3. Place portrait splash at drawable/splash.png as default fallback for all densities/orientations
const portSplash = path.join(srcRes, 'drawable-port', 'splash.png');
const defaultDrawable = path.join(destRes, 'drawable');
fs.mkdirSync(defaultDrawable, { recursive: true });
if (fs.existsSync(portSplash)) {
  fs.copyFileSync(portSplash, path.join(defaultDrawable, 'splash.png'));
}

// 4. Write density-qualified drawable-port-nodpi and drawable-land-nodpi so Android never scales poorly
for (const [orient, srcName] of [
  ['port', 'drawable-port'],
  ['land', 'drawable-land'],
]) {
  const srcSplash = path.join(srcRes, srcName, 'splash.png');
  if (!fs.existsSync(srcSplash)) continue;
  const targetDir = path.join(destRes, `drawable-${orient}-nodpi`);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.copyFileSync(srcSplash, path.join(targetDir, 'splash.png'));
}

// 5. Ensure values/colors.xml, values/styles.xml & values-v31/styles.xml use official dark #080C17 splash + ChrystMaze icon
const valuesDir = path.join(destRes, 'values');
fs.mkdirSync(valuesDir, { recursive: true });

const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">#080C17</color>
    <color name="colorPrimaryDark">#080C17</color>
    <color name="colorAccent">#F59E0B</color>
</resources>
`;
fs.writeFileSync(path.join(valuesDir, 'colors.xml'), colorsXml, 'utf8');

const stylesPath = path.join(valuesDir, 'styles.xml');
const splashStyleXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
        <item name="android:windowBackground">#080C17</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">#080C17</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="android:windowBackground">@drawable/splash</item>
        <item name="windowSplashScreenBackground">#080C17</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;
fs.writeFileSync(stylesPath, splashStyleXml, 'utf8');

const valuesV31Dir = path.join(destRes, 'values-v31');
fs.mkdirSync(valuesV31Dir, { recursive: true });
const stylesV31Xml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:windowSplashScreenBackground">#080C17</item>
        <item name="android:windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;
fs.writeFileSync(path.join(valuesV31Dir, 'styles.xml'), stylesV31Xml, 'utf8');

// 6. Ensure Android app display name is CHRYSTMAZE (preserves package_name / custom_url_scheme)
const stringsPath = path.join(valuesDir, 'strings.xml');
if (fs.existsSync(stringsPath)) {
  let stringsXml = fs.readFileSync(stringsPath, 'utf8');
  stringsXml = stringsXml.replace(
    /<string name="app_name">[^<]*<\/string>/,
    '<string name="app_name">CHRYSTMAZE</string>',
  );
  stringsXml = stringsXml.replace(
    /<string name="title_activity_main">[^<]*<\/string>/,
    '<string name="title_activity_main">CHRYSTMAZE</string>',
  );
  fs.writeFileSync(stringsPath, stringsXml, 'utf8');
}

// 7. If a capacitor.config.json is present, keep dark #080C17 SplashScreen without overwriting existing appId
const capConfigPath = path.join(root, 'capacitor.config.json');
if (fs.existsSync(capConfigPath)) {
  try {
    const cfg = JSON.parse(fs.readFileSync(capConfigPath, 'utf8'));
    cfg.appName = cfg.appName || 'CHRYSTMAZE';
    cfg.webDir = 'dist';
    cfg.backgroundColor = '#080C17';
    cfg.plugins = cfg.plugins || {};
    cfg.plugins.SplashScreen = {
      ...(cfg.plugins.SplashScreen || {}),
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: '#080C17',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    };
    fs.writeFileSync(capConfigPath, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  } catch (err) {
    console.warn('[android-assets] Could not patch capacitor.config.json:', err.message);
  }
}

console.log('[android-assets] Applied official CHRYSTMAZE icons, adaptive launcher XML, colors, and Splash Screen!');
