# AI Friend

Flutter chat app. No backend: chats and keys stay on the phone.

## Get the APK (no software to install)
1. Make a free account at github.com and create a new repository (private is fine).
2. Unzip this project. On the repository page choose "uploading an existing file",
   then drag in everything inside the `ai_friend` folder.
3. The `.github` folder is hidden on many computers and may be skipped. If it is
   missing after upload: Add file > Create new file, name it
   `.github/workflows/build-apk.yml`, paste in that file's contents, and save.
4. Open the Actions tab and wait for "Build APK" to finish.
5. Open the finished run and download `ai-friend-apk` at the bottom. Unzip it to
   get `app-release.apk`, then copy it to your phone and install.

This is a test build. Before installing a newer one you may need to uninstall the
old one (that erases saved chats). A permanent signing key fixes this later.

## First run
Tap Settings, pick a provider, paste your API key, tap "Choose from list", Save.

## Build on your own computer
    flutter create . --platforms=android
    flutter run
Then add the INTERNET permission to android/app/src/main/AndroidManifest.xml
for release builds.

## Where things are
    lib/persona.dart    how the AI talks (edit this to change its personality)
    lib/ai_client.dart  connections to the AI companies
    lib/screens/        chat and settings screens
    lib/widgets/        glass panels, 3D orb, sidebar
