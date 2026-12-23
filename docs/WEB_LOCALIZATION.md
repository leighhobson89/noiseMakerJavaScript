# Web localization

Choose English, Spanish, German, French or Portuguese at the top of setup. The dashboard also has a Language selector. Changes take effect immediately and are saved in browser local storage when available. The default is English.

The translation strings are in translations.js. webI18n.js handles language validation, formatting and interface updates. Keep text keys in index.html and generated UI labels in sync when adding controls. Runtime messages from browser APIs may contain untranslated browser-provided details.

The web build includes both localization modules. Chrome checks confirmed setup labels and language selection for all five languages. Node tests cover switching languages during a run. Native speaker review remains outstanding.
