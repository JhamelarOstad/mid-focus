# Only leave out what is never used: nothing is renamed or rewritten, so errors stay readable and nothing behaves differently.
-dontobfuscate
-dontoptimize
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
# All of the app itself. The page calls Bridge by name.
-keep class io.github.jhamelarostad.midfocus.** { *; }
# Discord's library calls its Java part by name from native code.
-keep class com.discord.** { *; }
-dontwarn com.discord.**
