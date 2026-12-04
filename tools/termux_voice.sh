#!/data/data/com.termux/files/usr/bin/bash
# Run inside Termux. Expects langhist-site-voice-ready.zip in your phone's Downloads folder.
set -e
termux-setup-storage || true
pkg update -y
pkg install -y python unzip zip
pip install --upgrade edge-tts
rm -rf ~/langhist && mkdir ~/langhist && cd ~/langhist
unzip -q ~/storage/downloads/langhist-site-voice-ready.zip
python tools/make_voice.py --voice ar-SA-HamedNeural --rate -5%
zip -qr ~/storage/downloads/langhist-site-with-voice.zip . -x "tools/shots/*"
echo "Done: ~/storage/downloads/langhist-site-with-voice.zip"
