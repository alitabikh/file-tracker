# متابعة الملفات: دليل التشغيل

التطبيق مجاني بالكامل: GitHub Pages للاستضافة، وFirebase (خطة Spark المجانية) للحفظ والمزامنة، وGoogle Drive للنسخ الاحتياطية.

## 1. جرّبه على الكمبيوتر (بلا أي إعداد)

من داخل مجلد `file-tracker`، شغّل هالأمر:

```
python3 -m http.server 8000
```

وبعدين افتح بالمتصفح: http://localhost:8000

بهالوضع ("وضع محلي") المعلومات بتنحفظ على هالجهاز بس.

## 2. ارفعه على GitHub Pages

1. اعمل repository جديد على GitHub اسمه `file-tracker` (Public).
2. من داخل المجلد، ارفع الملفات بهالأمر (بدّل `USERNAME` باسم حسابك):

```
git init && git add . && git commit -m "first version" && git branch -M main && git remote add origin https://github.com/USERNAME/file-tracker.git && git push -u origin main
```

3. على GitHub: Settings › Pages › Source: **Deploy from a branch** › Branch: `main` / `(root)` › Save.
4. بعد دقيقة بيصير التطبيق على: `https://USERNAME.github.io/file-tracker/`

## 3. اربط Firebase (للمزامنة بين الأجهزة)

1. ادخل على https://console.firebase.google.com واعمل **Add project** (فيك تطفي Google Analytics).
2. **Build › Authentication › Get started › Google** › فعّلها واحفظ.
3. **Authentication › Settings › Authorized domains** › Add domain: `USERNAME.github.io`
4. **Build › Firestore Database › Create database** › Production mode › اختار منطقة قريبة (مثلاً `eur3`).
5. **Firestore › Rules**: امسح الموجود، والصق محتوى ملف `firestore.rules`، **وبدّل `DEVELOPER_EMAIL@gmail.com` بإيميلك (المطوّر) و`TEACHER_EMAIL@gmail.com` بإيميل المعلمة** (هون بس، مش بالكود)، وبعدين **Publish**.
   هيك ما في غير هالحسابين بيقدروا يفوتوا، وكل حساب إلو مساحة منفصلة: تجاربك ما بتختلط بمعلومات المعلمة. لزيادة معلمة جديدة لاحقاً، زيد إيميلها على القائمة واكبس Publish.
6. **Project settings** (الدولاب) › Your apps › زر الويب `</>` › سجّل التطبيق › انسخ قيم `firebaseConfig`.
7. الصق القيم بملف `firebase-config.js`، وارفع التعديل:

```
git commit -am "connect firebase" && git push
```

خطة Spark مجانية وما بتطلب بطاقة دفع.

## 4. فعّل النسخ على Google Drive

1. ادخل على https://console.cloud.google.com واختار **نفس مشروع Firebase**.
2. **APIs & Services › Library** › دوّر على **Google Drive API** › Enable.
3. **APIs & Services › OAuth consent screen**: إذا كان التطبيق بوضع Testing، زيد إيميلك وإيميل المعلمة بـ **Test users**. أو اعمل **Publish app**. صلاحية `drive.file` بتخلّي التطبيق يشوف بس الملفات اللي هو عملها على Drive، مش كل ملفاتها.

## 5. نزّله على التلفون

- **أندرويد (Chrome):** افتح رابط التطبيق › القائمة ⋮ › **Add to Home screen / تثبيت التطبيق**.
- **آيفون (Safari):** افتح الرابط › زر المشاركة › **Add to Home Screen**.

## الأمان والخصوصية

- الكود على GitHub **عام**، ولهيك ما فيه ولا اسم طالبة، ولا إيميل، ولا كلمة سر.
- **أسماء الطالبات** بملف لحالها: `students-initial.json` (برّا مجلد الكود). أول مرة بتفتحي التطبيق: "النسخ الاحتياطي" › "استرجاع من ملف" › اختاري هالملف. **لا ترفعيه على GitHub**، وملف `.gitignore` بيمنع رفعه بالغلط.
- قيم `firebase-config.js` مش سرّية. Google عاملتها لتكون جوّا كود الموقع، والحماية الحقيقية هي قواعد Firestore (الخطوة 3.5).
- ما تحطّي بالكود أي token أو كلمة سر أو إيميل. الإيميل بينكتب بقواعد Firestore على موقع Firebase بس.
- النسخ الاحتياطية (JSON وExcel) فيها أسماء الطالبات، فخلّيها على جهاز المعلمة أو على Drive تبعها، وما ترفعيها على GitHub.

## ملاحظات مهمة

- **أول دخول بحساب Google** بيعمل الملفات التلاتة فاضية، وبعدين بتسترجعي `students-initial.json`. إذا كنتي شغّالة بالوضع المحلي وبدك تنقلي العلامات: من "النسخ الاحتياطي" احفظي نسخة على الجهاز **قبل** ربط Firebase، وبعد الدخول استرجعيها.
- **النسخة الأسبوعية على Drive:** المتصفحات ما بتسمح لأي موقع يفوت على Drive بلا كبسة من المستخدمة. لهيك، كل ما يمرق أسبوع، التطبيق بيطلّع تنبيه فيه زر "احفظ على Drive"، وبكبسة وحدة بتنحفظ النسخة.
- **بلا إنترنت:** التعليم بيشتغل عادي، وفوق بيبيّن "X تعديلات بانتظار الإنترنت". لما يرجع النت بيتزامن كل شي لحاله.
- **سنة جديدة:** من الإعدادات › "بلّشي سنة جديدة". السنة القديمة بتضلّ محفوظة وبتقدري ترجعي تفتحيها.
- **ملف جديد:** من الإعدادات › "إضافة ملف جديد"، بلا أي تعديل بالكود.

## الملفات

| الملف | شو بيعمل |
|---|---|
| `index.html` | الصفحة الرئيسية |
| `app.js` | كل منطق التطبيق |
| `styles.css` | التصميم (الناعم، زهري وبنفسجي) |
| `firebase-config.js` | إعدادات Firebase (فاضية = وضع محلي) |
| `firestore.rules` | قواعد الأمان لقاعدة البيانات |
| `sw.js`، `manifest.webmanifest`، `icons/` | التثبيت على التلفون والعمل بلا إنترنت |
