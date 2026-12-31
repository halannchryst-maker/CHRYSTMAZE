# Règles ProGuard / R8 pour CHRYSTMAZE (Capacitor + WebView JS bridge + SplashScreen)

# Conserver les numéros de ligne pour diagnostiquer proprement les crashs release
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Conserver les interfaces JavaScript exposées à la WebView
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Conserver le bridge Capacitor et les plugins enregistrés par réflexion
-keep class com.getcapacitor.** { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-keep class * extends com.getcapacitor.BridgeActivity { *; }
-keep class com.chryst.maze.MainActivity { *; }
-keep class com.chryst.maze.MainActivity$NativeBridge { *; }

# Conserver AndroidX SplashScreen
-keep class androidx.core.splashscreen.** { *; }
