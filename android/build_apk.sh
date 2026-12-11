#!/bin/bash
set -e
TC=/downloads/android/tc
BT=$TC/android-14
JAR=$TC/plat/android-34/android.jar
JDK=$TC/jdk-17.0.21.1+2
APP=/downloads/activation/android
OUT=$APP/out
KS=$APP/keys/joker-activation-release.jks
KSPW=$APP/keys/pw.txt
export JAVA_HOME=$JDK
export PATH=$JDK/bin:$PATH

rm -rf $OUT && mkdir -p $OUT/classes $OUT/dex

echo "== 1. resources"
$BT/aapt2 compile --dir $APP/res -o $OUT/res.zip
$BT/aapt2 link -o $OUT/base.apk -I $JAR \
  --manifest $APP/AndroidManifest.xml \
  -A $APP/assets \
  --min-sdk-version 23 --target-sdk-version 34 \
  --version-code 102 --version-name "1.0.2" \
  $OUT/res.zip

echo "== 2. javac"
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $JAR -classpath $JAR -d $OUT/classes \
  $(find $APP/java -name '*.java') > $OUT/javac.log 2>&1 || { echo "javac failed"; grep -v "bootstrap class path" $OUT/javac.log | head -20; exit 1; }

echo "== 3. d8"
$BT/d8 --lib $JAR --min-api 23 --output $OUT/dex $(find $OUT/classes -name '*.class')

echo "== 4. package"
cd $OUT/dex && zip -q -X $OUT/base.apk classes.dex && cd $OUT
$BT/zipalign -f 4 $OUT/base.apk $OUT/aligned.apk

echo "== 5. keystore"
if [ ! -f $KS ]; then
  if [ ! -f $KSPW ]; then python3 -c "import secrets,string;a=string.ascii_letters+string.digits;print(''.join(secrets.choice(a) for _ in range(28)))" > $KSPW; chmod 600 $KSPW; fi
  PW=$(cat $KSPW)
  keytool -genkeypair -keystore $KS -alias jokerac -keyalg RSA -keysize 2048 -validity 12000 \
    -storepass "$PW" -keypass "$PW" -dname "CN=Joker Phone Activation, OU=Mobile, O=Joker Phone, L=Cairo, C=EG" 2>&1 | tail -2
  echo "keystore created: $KS"
fi
PW=$(cat $KSPW)

echo "== 6. sign"
rm -f /downloads/Joker-Phone-Activation-1.0.2.apk
$BT/apksigner sign --ks $KS --ks-key-alias jokerac --ks-pass pass:"$PW" --key-pass pass:"$PW" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out /downloads/Joker-Phone-Activation-1.0.2.apk $OUT/aligned.apk

echo "== 7. verify"
$BT/apksigner verify --print-certs /downloads/Joker-Phone-Activation-1.0.2.apk
ls -l /downloads/Joker-Phone-Activation-1.0.2.apk
