# Teletalk Form Autofill

![version](https://img.shields.io/badge/version-3.0-0f766e) ![manifest](https://img.shields.io/badge/Manifest-V3-blue)

**Fill a Bangladesh government job application once, then reuse it.** A Chrome and Edge extension for application forms on `teletalk.com.bd`.

[বাংলা নির্দেশিকা ও স্ক্রিনশট](#বাংলা)

## Features
- Save a filled form and fill later forms in one click
- Multiple named profiles, with guards against mixing people's data
- Handles dependent dropdowns such as district and upazila
- Backup and restore as a JSON file
- No server: data stays in your browser

## Installation
1. Click **Code → Download ZIP** and extract it.
2. Open `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and select the `teletalk-autofill` folder.

## Usage
The interface is in Bangla.

| Task | What to do |
|---|---|
| Add a person | Type a name and press **নতুন যোগ** |
| Save | Fill the form by hand, then press **Save** before submitting |
| Fill | Open a new form and press **ফর্ম পূরণ করুন** |
| Back up | Press **Backup / ফিরিয়ে আনুন** |

Always check the filled form. Captcha, declaration, photo, signature and submit are up to you.

## Privacy
- Saved data is **not encrypted** and is never sent anywhere.
- The extension can access a page only after you open it there.
- Backup files hold NID and phone numbers in plain text. Never share or commit them.
- Save another person's data only with their permission.

## Testing
```bash
pip install playwright
playwright install chromium
python tests/e2e.py
```
23 checks run in Chromium with the extension APIs mocked.

## Versions
| Version | Highlights | Status |
|---|---|---|
| [v1.0](docs/v1.0.md) | Single profile | Old |
| [v2.0](docs/v2.0.md) | Multiple profiles | Old |
| [**v3.0**](docs/v3.0.md) | Backup, bug fixes, tests | **Recommended** |

## Limitations
Works on Teletalk sites only, and forms differ between circulars. Not affiliated with Teletalk Bangladesh.

---

## বাংলা

টেলিটকের চাকরির আবেদন ফর্ম একবার পূরণ করে Save করলে পরের বার এক ক্লিকে পূরণ করা যায়।

### ইনস্টল
১. **Code → Download ZIP** দিয়ে নামিয়ে Extract করুন।
২. `chrome://extensions` খুলে **Developer mode** চালু করুন।
৩. **Load unpacked** চেপে `teletalk-autofill` ফোল্ডারটা বাছুন।

### ব্যবহার
*স্ক্রিনশটগুলো নমুনা তথ্য ও ডেমো ফর্ম দিয়ে তোলা, আসল টেলিটক সাইট নয়।*

**ধাপ ১:** নাম লিখে **নতুন যোগ** চাপুন। ফর্ম হাতে পূরণ করে **Save** চাপুন।

<img src="docs/images/popup-save.png" width="320" alt="Save করার পর পপআপ">

**ধাপ ২:** পরের বার ফর্ম খুলে **ফর্ম পূরণ করুন** চাপুন। পূরণ হওয়া ঘরে সবুজ দাগ থাকবে।

<img src="docs/images/filled-form.png" width="380" alt="পূরণ হওয়া ডেমো ফর্ম">

**সতর্কতা:** ভুল নাম বাছা থাকলে Save করার সময় সতর্ক করা হয়।

<img src="docs/images/popup-warning.png" width="320" alt="ভুল ব্যক্তি বাছার সতর্কতা">

**ধাপ ৩:** **Backup / ফিরিয়ে আনুন** থেকে তথ্যের ফাইল নামান বা ফিরিয়ে আনুন।

<img src="docs/images/backup.png" width="460" alt="Backup পেজ">

### সাবধানতা
- তথ্য এনক্রিপ্ট করা থাকে না, তাই দোকান বা অন্যের PC-তে ব্যবহার করবেন না।
- backup ফাইল কাউকে দেবেন না, GitHub-এও তুলবেন না।
- submit করার আগে সব ঘর মিলিয়ে দেখুন।
