# Sky

An engine for flying through the real sky and filming it.

Stand under the sky that is up right now, pick a place, and fly into it in one unbroken zoom. Slide through every kind of light, from radio to gamma rays. Save views as shots and turn them into a video.

- 24 famous places, and every other place JWST has photographed, with the date
- JWST coverage: every patch of sky it has a picture of, marked on the sky, with its exact outline close up
- Twelve kinds of light, in true wavelength order, on one slider
- Compare any two telescopes side by side, or lay one over the other
- A video editor: a timeline of shots, voice, pointers and music, with scrubbing, trimming, undo and saved projects
- Record your voice shot by shot, with your script on screen. Each shot stretches to fit what you say
- A toolkit to drag from: the Moon, Earth, Sun, planets, Solar System, Milky Way, a black hole or your own pictures, at true scale, with labels for diameter, radius, circumference and distance
- Circles, arrows, rulers, labels and a light year counter that stay fixed to the sky, brought in on cue while you record
- Save the finished film as an MP4 with sound, in 16:9 or 9:16, with a list of credits to paste under it
- Remove noise from JWST pictures, and pull galaxies apart in 3D
- Click a star or galaxy to look it up in public catalogues

## Run it

You need Python 3.9 or newer and Chrome. There is nothing else to install.

    python3 sky.py

Your browser opens by itself. More in `START HERE.txt`. Picture and data credits are in `CREDITS.txt`.

## On your phone

Open https://sprintengine.github.io/sky/ outside, press Start and allow the camera, motion and location. Hold the phone up, then tap the sky to zoom in. If the stars are a little off, open settings and choose Line up with the real sky.

The phone page is `web/phone.html`. It runs without the computer and gets its pictures straight from the telescope archives. The `gh-pages` branch holds the published copy.
