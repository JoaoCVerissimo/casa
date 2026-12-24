Files for the tests that would be too much work to make on the spot. Nobody owns them: they are test pictures, a tone, a drawing made of numbers, and six seconds of silence.

- `film.mp4` and `old.avi`: `ffmpeg -f lavfi -i testsrc2 -f lavfi -i sine=f=440`, two seconds of H.264 and AAC, and one second of MPEG-4 and MP3.
- `phone.heic`: a small drawing, saved with `sips -s format heic`, the way an iPhone does it.
- `chapters.m4b`, `chapters.mp3` and `chapters.opus`: silence with three chapters in it, like an audiobook. `ffmpeg -f lavfi -t 6 -i anullsrc=r=16000:cl=mono -i chapters.txt -map 0:a -map_metadata 1 -map_chapters 1`, where `chapters.txt` says when each chapter begins, the way ffmpeg wants to hear it.
