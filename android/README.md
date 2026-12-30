# Happetite for Google Play

This Android project opens the publicly hosted Happetite Progressive Web App in a Trusted Web Activity. It uses the same menu, accounts, orders, and tracking as the website. The package identifier defaults to `com.happetite.ordering`. Confirm that it is available or choose your final identifier before the first Play release.

## 1. Publish the website

Deploy the React build and Django backend at one public HTTPS origin. The root README and `happetite/docs/SETUP.md` cover hosting, database and Redis configuration. Open the public site and verify sign-in, checkout, rider geolocation, and tracking. The installed browser app and Google Play build use this same URL.

## 2. Build and sign the Android App Bundle

Open the `android` folder in Android Studio. Use JDK 17 or 21 and install Android SDK Platform 36. Add these Gradle properties in your own Gradle user configuration or pass them on the command line. Replace the example domain with your public site.

```properties
happetiteUrl=https://YOUR_PUBLIC_DOMAIN/
happetiteAppId=com.happetite.ordering
happetiteVersionCode=1
happetiteVersionName=1.0.0
```

In Android Studio, select **Build → Generate Signed App Bundle / APK → Android App Bundle**. Use the upload key for your own Play Console account. Keep the keystore and its credentials outside the project and release ZIP. Increase the version code for every subsequent Play upload.

To build an unsigned bundle for a build check using PowerShell, run this inside `android`.

```powershell
.\gradlew.bat bundleRelease "-PhappetiteUrl=https://YOUR_PUBLIC_DOMAIN/"
```

On macOS or Linux, use `./gradlew` with the same arguments.

## 3. Verify the website against the Play app

Create the app in your Google Play Console account and enable Play App Signing. Copy the **App signing key certificate** SHA-256 fingerprint, then use it in `assetlinks.example.json`. If you changed the package ID, update it in the JSON too.

Deploy the completed file at `https://YOUR_PUBLIC_DOMAIN/.well-known/assetlinks.json`. Serve it over HTTPS with JSON content type and no redirect. The app must use the exact same host. Google uses this file to verify the relationship between your website and the Play-distributed app.

## 4. Test and submit

Upload your signed AAB to an internal test track. Install that version from Play on an Android phone and verify that it opens Happetite, shows the cart, provides location permission when needed, and keeps checkout and tracking working. Test the connection-loss screen as well.

Complete the listing, privacy policy URL, data safety form, app-access notes and any testing requirements that Play Console displays for your account. Use test sign-in credentials for reviewers if requested. Check Google's current target-API rules when submitting. Publication and review status are managed in your Play Console account.
