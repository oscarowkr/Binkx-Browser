plugins {
    id("com.android.application")
}

android {
    namespace = "com.oscar.binkx"
    compileSdk = 35

    defaultConfig {
        // Same ID forever, so every new version installs as an UPDATE to Binkx, never a second app
        applicationId = "com.oscar.binkx"
        minSdk = 26
        targetSdk = 35
        // version lives in /VERSION (shared with Windows). code = major*10000 + minor*100 + patch
        val v = rootProject.file("VERSION").readText().trim()
        val (ma, mi, pa) = v.split(".").map { it.toInt() }
        // old builds were 1.10–1.12.x; versions now match the public name (1.1, 1.2…) and sit above them
        versionCode = if (ma == 1 && mi >= 10) ma * 10000 + mi * 100 + pa else 100000 + ma * 10000 + mi * 100 + pa
        versionName = v
    }

    // Release key comes from GitHub secrets (never committed). Same key forever = every version installs as an update.
    signingConfigs {
        create("binkx") {
            storeFile = file("release.jks")
            storePassword = System.getenv("BINKX_KEY_PASSWORD") ?: ""
            keyAlias = "binkx"
            keyPassword = System.getenv("BINKX_KEY_PASSWORD") ?: ""
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("binkx")
        }
    }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.work:work-runtime:2.9.1")
    // Sign in with Google
    implementation("androidx.credentials:credentials:1.3.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.3.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
}
