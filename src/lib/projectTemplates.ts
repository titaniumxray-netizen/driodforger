import type { AndroidFramework } from '../types/droidforge.ts';

export interface TemplateFile {
  path: string;
  content: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  framework: AndroidFramework;
  description: string;
  defaultPackage: string;
  files: (appName: string, packageName: string) => TemplateFile[];
}

function packageToPath(pkg: string): string {
  return pkg.replace(/\./g, '/');
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'kotlin-compose',
    name: 'Native Kotlin (Compose)',
    framework: 'kotlin',
    description: 'Modern Material 3 Android app with Gradle Kotlin DSL and Jetpack Compose.',
    defaultPackage: 'com.droidforge.starter',
    files: (appName, pkg) => [
      {
        path: 'settings.gradle.kts',
        content: `pluginManagement {\n    repositories {\n        google()\n        mavenCentral()\n        gradlePluginPortal()\n    }\n}\ndependencyResolutionManagement {\n    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)\n    repositories {\n        google()\n        mavenCentral()\n    }\n}\n\nrootProject.name = "${appName}"\ninclude(":app")\n`,
      },
      {
        path: 'build.gradle.kts',
        content: `plugins {\n    id("com.android.application") version "8.7.2" apply false\n    id("org.jetbrains.kotlin.android") version "2.0.21" apply false\n    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false\n}\n`,
      },
      {
        path: 'gradle/wrapper/gradle-wrapper.properties',
        content: `distributionBase=GRADLE_USER_HOME\ndistributionPath=wrapper/dists\ndistributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip\nzipStoreBase=GRADLE_USER_HOME\nzipStorePath=wrapper/dists\n`,
      },
      {
        path: 'app/build.gradle.kts',
        content: `plugins {\n    id("com.android.application")\n    id("org.jetbrains.kotlin.android")\n    id("org.jetbrains.kotlin.plugin.compose")\n}\n\nandroid {\n    namespace = "${pkg}"\n    compileSdk = 35\n\n    defaultConfig {\n        applicationId = "${pkg}"\n        minSdk = 24\n        targetSdk = 35\n        versionCode = 1\n        versionName = "1.0.0"\n    }\n\n    buildTypes {\n        release {\n            isMinifyEnabled = false\n            proguardFiles(\n                getDefaultProguardFile("proguard-android-optimize.txt"),\n                "proguard-rules.pro"\n            )\n        }\n    }\n\n    compileOptions {\n        sourceCompatibility = JavaVersion.VERSION_17\n        targetCompatibility = JavaVersion.VERSION_17\n    }\n\n    kotlinOptions {\n        jvmTarget = "17"\n    }\n\n    buildFeatures {\n        compose = true\n    }\n}\n\ndependencies {\n    implementation("androidx.core:core-ktx:1.15.0")\n    implementation("androidx.activity:activity-compose:1.9.3")\n    implementation(platform("androidx.compose:compose-bom:2024.11.00"))\n    implementation("androidx.compose.material3:material3")\n    implementation("androidx.compose.ui:ui-tooling-preview")\n}\n`,
      },
      {
        path: 'app/src/main/AndroidManifest.xml',
        content: `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application\n        android:allowBackup="true"\n        android:label="@string/app_name"\n        android:supportsRtl="true"\n        android:theme="@android:style/Theme.Material.NoActionBar">\n        <activity\n            android:name=".MainActivity"\n            android:exported="true"\n            android:screenOrientation="portrait">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n`,
      },
      {
        path: 'app/src/main/res/values/strings.xml',
        content: `<resources>\n    <string name="app_name">${appName}</string>\n</resources>\n`,
      },
      {
        path: `app/src/main/java/${packageToPath(pkg)}/MainActivity.kt`,
        content: `package ${pkg}\n\nimport android.os.Bundle\nimport androidx.activity.ComponentActivity\nimport androidx.activity.compose.setContent\nimport androidx.compose.foundation.background\nimport androidx.compose.foundation.layout.Arrangement\nimport androidx.compose.foundation.layout.Column\nimport androidx.compose.foundation.layout.fillMaxSize\nimport androidx.compose.foundation.layout.padding\nimport androidx.compose.material3.Button\nimport androidx.compose.material3.MaterialTheme\nimport androidx.compose.material3.Text\nimport androidx.compose.runtime.Composable\nimport androidx.compose.runtime.getValue\nimport androidx.compose.runtime.mutableIntStateOf\nimport androidx.compose.runtime.remember\nimport androidx.compose.runtime.setValue\nimport androidx.compose.ui.Alignment\nimport androidx.compose.ui.Modifier\nimport androidx.compose.ui.graphics.Color\nimport androidx.compose.ui.unit.dp\n\nclass MainActivity : ComponentActivity() {\n    override fun onCreate(savedInstanceState: Bundle?) {\n        super.onCreate(savedInstanceState)\n        setContent {\n            MaterialTheme {\n                HomeScreen("${appName}")\n            }\n        }\n    }\n}\n\n@Composable\nfun HomeScreen(appName: String) {\n    var count by remember { mutableIntStateOf(0) }\n\n    Column(\n        modifier = Modifier\n            .fillMaxSize()\n            .background(Color(0xFF0B0F14))\n            .padding(24.dp),\n        horizontalAlignment = Alignment.CenterHorizontally,\n        verticalArrangement = Arrangement.Center\n    ) {\n        Text(text = appName, color = Color(0xFFE6EDF3), style = MaterialTheme.typography.headlineMedium)\n        Text(\n            text = "Tap count: $count",\n            color = Color(0xFF8B949E),\n            modifier = Modifier.padding(vertical = 16.dp)\n        )\n        Button(onClick = { count += 1 }) {\n            Text("Increment Counter")\n        }\n    }\n}\n`,
      },
    ],
  },
  {
    id: 'java-classic',
    name: 'Native Java (AndroidX)',
    framework: 'java',
    description: 'Lightweight Java Activity template with XML layouts and Gradle build scripts.',
    defaultPackage: 'com.droidforge.javalab',
    files: (appName, pkg) => [
      {
        path: 'settings.gradle',
        content: `rootProject.name = "${appName}"\ninclude ':app'\n`,
      },
      {
        path: 'build.gradle',
        content: `plugins {\n    id 'com.android.application' version '8.7.2' apply false\n}\n`,
      },
      {
        path: 'gradle/wrapper/gradle-wrapper.properties',
        content: `distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip\n`,
      },
      {
        path: 'app/build.gradle',
        content: `plugins {\n    id 'com.android.application'\n}\n\nandroid {\n    namespace '${pkg}'\n    compileSdk 35\n\n    defaultConfig {\n        applicationId "${pkg}"\n        minSdk 24\n        targetSdk 35\n        versionCode 1\n        versionName "1.0.0"\n    }\n\n    compileOptions {\n        sourceCompatibility JavaVersion.VERSION_17\n        targetCompatibility JavaVersion.VERSION_17\n    }\n}\n\ndependencies {\n    implementation 'androidx.appcompat:appcompat:1.7.0'\n    implementation 'com.google.android.material:material:1.12.0'\n}\n`,
      },
      {
        path: 'app/src/main/AndroidManifest.xml',
        content: `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application\n        android:allowBackup="true"\n        android:label="@string/app_name"\n        android:theme="@style/Theme.Material3.Dark.NoActionBar">\n        <activity\n            android:name=".MainActivity"\n            android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n`,
      },
      {
        path: 'app/src/main/res/values/strings.xml',
        content: `<resources>\n    <string name="app_name">${appName}</string>\n</resources>\n`,
      },
      {
        path: `app/src/main/java/${packageToPath(pkg)}/MainActivity.java`,
        content: `package ${pkg};\n\nimport android.os.Bundle;\nimport android.widget.TextView;\nimport androidx.appcompat.app.AppCompatActivity;\n\npublic class MainActivity extends AppCompatActivity {\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        super.onCreate(savedInstanceState);\n        TextView label = new TextView(this);\n        label.setText("${appName} running natively");\n        label.setPadding(48, 96, 48, 48);\n        setContentView(label);\n    }\n}\n`,
      },
    ],
  },
  {
    id: 'flutter-app',
    name: 'Flutter Mobile',
    framework: 'flutter',
    description: 'Cross-platform Dart starter with Android Gradle runner configuration.',
    defaultPackage: 'com.droidforge.flutterapp',
    files: (appName, pkg) => [
      {
        path: 'pubspec.yaml',
        content: `name: ${appName.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'droidforge_flutter'}\ndescription: Built with DROIDFORGE\npublish_to: 'none'\nversion: 1.0.0+1\n\nenvironment:\n  sdk: '>=3.4.0 <4.0.0'\n\ndependencies:\n  flutter:\n    sdk: flutter\n\nflutter:\n  uses-material-design: true\n`,
      },
      {
        path: 'lib/main.dart',
        content: `import 'package:flutter/material.dart';\n\nvoid main() => runApp(const DroidApp());\n\nclass DroidApp extends StatelessWidget {\n  const DroidApp({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return MaterialApp(\n      title: '${appName}',\n      theme: ThemeData.dark(useMaterial3: true),\n      home: const Scaffold(\n        body: Center(\n          child: Text('${appName} — Flutter Android'),\n        ),\n      ),\n    );\n  }\n}\n`,
      },
      {
        path: 'android/app/build.gradle',
        content: `plugins {\n    id "com.android.application"\n    id "kotlin-android"\n    id "dev.flutter.flutter-gradle-plugin"\n}\n\nandroid {\n    namespace = "${pkg}"\n    compileSdk = 35\n    defaultConfig {\n        applicationId = "${pkg}"\n        minSdk = 24\n        targetSdk = 35\n        versionCode = 1\n        versionName = "1.0.0"\n    }\n}\n`,
      },
      {
        path: 'android/app/src/main/AndroidManifest.xml',
        content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application android:label="${appName}" android:name="\${applicationName}">\n        <activity android:name=".MainActivity" android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN"/>\n                <category android:name="android.intent.category.LAUNCHER"/>\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n`,
      },
    ],
  },
  {
    id: 'capacitor-hybrid',
    name: 'Capacitor / Web to APK',
    framework: 'capacitor',
    description: 'Wrap a TypeScript or web app into an Android APK/AAB using Capacitor.',
    defaultPackage: 'com.droidforge.capacitor',
    files: (appName, pkg) => [
      {
        path: 'package.json',
        content: JSON.stringify(
          {
            name: appName.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'droidforge-cap',
            version: '1.0.0',
            dependencies: {
              '@capacitor/core': '^6.2.0',
              '@capacitor/android': '^6.2.0',
            },
            devDependencies: {
              '@capacitor/cli': '^6.2.0',
            },
          },
          null,
          2,
        ),
      },
      {
        path: 'capacitor.config.json',
        content: JSON.stringify(
          {
            appId: pkg,
            appName,
            webDir: 'dist',
          },
          null,
          2,
        ),
      },
      {
        path: 'android/app/build.gradle',
        content: `apply plugin: 'com.android.application'\n\nandroid {\n    namespace "${pkg}"\n    compileSdk 35\n    defaultConfig {\n        applicationId "${pkg}"\n        minSdk 24\n        targetSdk 35\n        versionCode 1\n        versionName "1.0.0"\n    }\n}\n`,
      },
      {
        path: 'android/app/src/main/AndroidManifest.xml',
        content: `<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <uses-permission android:name="android.permission.INTERNET" />\n    <application android:label="${appName}">\n        <activity android:name=".MainActivity" android:exported="true">\n            <intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>\n        </activity>\n    </application>\n</manifest>\n`,
      },
    ],
  },
];
