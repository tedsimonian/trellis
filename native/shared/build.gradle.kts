import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.androidMultiplatformLibrary)
    alias(libs.plugins.ktlint)
}

ktlint {
    version.set(libs.versions.ktlint.get())
    android.set(true)
}

kotlin {
    android {
        namespace = "app.trellis.shared"
        compileSdk {
            version =
                release(
                    libs.versions.androidCompileSdk
                        .get()
                        .toInt(),
                ) {
                    minorApiLevel =
                        libs.versions.androidCompileSdkMinor
                            .get()
                            .toInt()
                }
        }
        minSdk =
            libs.versions.androidMinSdk
                .get()
                .toInt()
        compilerOptions {
            jvmTarget.set(JvmTarget.JVM_17)
        }
        withHostTest {}
    }

    jvm()

    listOf(
        iosArm64(),
        iosSimulatorArm64(),
    ).forEach { target ->
        target.binaries.framework {
            baseName = "Shared"
            isStatic = true
        }
    }

    sourceSets {
        commonTest.dependencies {
            implementation(kotlin("test"))
        }
    }
}

val repoRoot = rootProject.projectDir.parentFile

tasks.register<JavaExec>("connectCheck") {
    group = "verification"
    dependsOn("jvmJar")
    val compilation = kotlin.jvm().compilations.getByName("main")
    classpath = compilation.output.allOutputs + compilation.runtimeDependencyFiles
    mainClass.set("app.trellis.ConnectCheckKt")
    args(repoRoot.absolutePath)
    workingDir = rootProject.projectDir
}

tasks.register<JavaExec>("writePublicEnvPlist") {
    group = "build"
    dependsOn("jvmJar")
    val compilation = kotlin.jvm().compilations.getByName("main")
    classpath = compilation.output.allOutputs + compilation.runtimeDependencyFiles
    mainClass.set("app.trellis.WritePublicEnvPlistKt")
    args(
        repoRoot.absolutePath,
        rootProject.projectDir.resolve("iosApp/Trellis/GeneratedPublicEnv.plist").absolutePath,
    )
    workingDir = rootProject.projectDir
}
