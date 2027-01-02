Files for the tests that would be too much work to make on the spot. Nobody owns them: they are test pictures, a tone, a drawing made of numbers, and six seconds of silence.

- `film.mp4` and `old.avi`: `ffmpeg -f lavfi -i testsrc2 -f lavfi -i sine=f=440`, two seconds of H.264 and AAC, and one second of MPEG-4 and MP3.
- `phone.heic`: a small drawing, saved with `sips -s format heic`, the way an iPhone does it.
- `chapters.m4b`, `chapters.mp3` and `chapters.opus`: silence with three chapters in it, like an audiobook. `ffmpeg -f lavfi -t 6 -i anullsrc=r=16000:cl=mono -i chapters.txt -map 0:a -map_metadata 1 -map_chapters 1`, where `chapters.txt` says when each chapter begins, the way ffmpeg wants to hear it.
- `phone.mov`: one second of the same, with what an iPhone writes into its films: `-movflags use_metadata_tags -metadata com.apple.quicktime.make=Apple`, the model, the software, the date, and a place in the middle of Lisbon. No iPhone was there.
- `old.wmv`: one second of WMV 8 and WMA, 320 by 180, thirty pictures a second, with a title and an author. It has to be exactly this one: the ffmpeg in the workshop never finished writing a JPEG out of it.
- `six.mp4`: six seconds of the same test picture, ten pictures a second, with a whole one every two seconds (`-g 20 -keyint_min 20 -sc_threshold 0`). That is where it can be cut without saving it again.
- `six.wmv`: the same six seconds as WMV 8 and WMA. Its own list of places is only a rough one, so whoever jumps to the whole picture at four seconds ends up at the one before.
- `rising.flac`: three seconds of a tone that rises and never repeats itself, in pieces of 512 samples.
- `alpha.pdf` and `beta.pdf`: four pages of A4 and three of American paper, printed by Chrome, with bookmarks and with links to other pages. `locked.pdf` is the first one with the password `secret`, saved by the PDF software of a Mac.
- `tulips.pdf`: one page printed by Chrome, with a photograph (a pattern made of numbers), a chart made of lines with words on it, and a table. Whoever makes an e-book of it has to find the first two.
