import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val installServer = "https://www.gdr-innovation.fr/api"
val keystorePropertiesFile = rootProject.file("keystore.properties")
val keystoreProperties = Properties()
if (!keystorePropertiesFile.isFile) {
    throw GradleException(
        "Fichier manquant : apps/relation-tel/keystore.properties (storePassword, keyAlias, keyPassword)."
    )
}
keystorePropertiesFile.inputStream().use { keystoreProperties.load(it) }

android {
    namespace = "fr.gdrinnovation.relation"
    compileSdk = 34

    defaultConfig {
        applicationId = "fr.gdrinnovation.relation"
        minSdk = 26
        targetSdk = 34
        versionCode = 25
        versionName = "0.19.0"
        buildConfigField("String", "SERVER", "\"$installServer\"")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        create("relation") {
            storeFile = file("../keystore/relation.jks")
            storePassword = keystoreProperties.getProperty("storePassword")
            keyAlias = keystoreProperties.getProperty("keyAlias")
            keyPassword = keystoreProperties.getProperty("keyPassword")
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("relation")
        }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("relation")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.4")
    implementation("com.google.android.material:material:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
}
