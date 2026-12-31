# Changelog

[简体中文](CHANGELOG.md) | **English**

This project follows the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) format, and version numbers follow [Semantic Versioning](https://semver.org/).

macOS and Windows are released together; installers and full release notes for each version are available on [GitHub Releases](https://github.com/timehijack/VShunt/releases).

## [1.2.1] - 2026-12-31

Build: `b8` (macOS / Windows)

### Added

- **More video formats**: supports opening mkv, avi, flv, webm, ts, m2ts, mts, mpg, mpeg, vob, 3gp, 3g2, qt and more (macOS open dialog, drag and drop, Dock, same-folder list and batch discovery; Windows open dialog, drag and drop and batch discovery); formats the system cannot play directly prepare a playable source without loss after confirmation: only the container is remuxed without re-encoding, incompatible audio is converted only, HEVC hev1 is corrected to hvc1; the playback source menu switches between original, remux and proxy, and supports cleaning cache and checking the source again (macOS)
- **Master export compatibility**: HEVC sources exported as master now have the compatibility tag corrected automatically; when the master audio is not supported by the target container, the pre-export check suggests switching to a preset that transcodes audio
- **Storage & Cache**: a new Storage & Cache page in Settings lists data folders for the current video and history automatically, and can scan a chosen folder manually; shows project data, cache and temporary file usage per video, with sorting by recent use, search, status filtering and pagination
- Before cleaning, choose video cache, audio cache, temporary & metadata categories, or clean the whole data folder (deletes only app-registered data, keeps unregistered files, and the currently open video cannot be selected); orphaned data whose source video is gone is flagged; external drives that are disconnected or inaccessible are flagged and never mistaken for deleted data; cleaning is disabled while tasks are busy
- Recognition audio is no longer deleted automatically when recognition finishes and is cleaned up manually instead
- **Custom export file names**: the Export Settings sheet has a File Name field with one-click clear and optional appending of timecode, segment start time and index; append toggles are saved with configuration and the name lasts only for this session; unnamed segments in a batch export get automatic indices (zero-padded at 10 or more), single-segment exports require a full name, and full audio export keeps the source file name; file name, timecode, segment start time, index and segment name are joined in a fixed order, with no stray separators when a part is off or empty
- **Fixed playhead dragging**: when zoomed in, dragging the fixed playhead grip on the timeline or waveform keeps the mouse cursor locked in place, letting you drag continuously from the same spot without moving the mouse back; dragging past either edge still responds immediately when you reverse direction; after release the cursor stays on the grip for another drag right away; normal dragging at 1× stays unchanged

### Improved

- **Dragging and continuous scrolling**: when dragging the timeline or waveform at high zoom or scrolling continuously with a trackpad, frames keep updating to the target frame instead of stalling during the drag or only updating after release (macOS)
- **Export spec menu**: the export spec menus in the segment list, Before Export and Quick Cut become a tabbed panel that lays out all specs and parameter summaries in one view; direct keys `1` for Master, `2` for Audio Only, `3–6` for built-in presets and `A–Z` for My Presets, plus arrow keys and `Tab`, with scrolling when there are many presets; the default export item shows a Default badge, and marking a default export with `⌘F` (macOS) / `Ctrl+F` (Windows) while the panel is open updates it in sync; selection takes effect immediately and closes the panel
- **Step-based video loading**: opening or switching videos shows step progress — reading video info → migrating project data when needed → preparing the playback source when needed (macOS, with progress while remuxing) → preparing the editor; the editor appears all at once when everything is ready, avoiding layout jumps; opening from the welcome page replaces it with a full-window loading page, while switching videos keeps the old editor under an overlay; cancel, retry / back are supported
- **Recently Opened**: history is no longer capped at 20 entries; the welcome page shows the latest 20 and supports Load more (20 at a time); the Open Recent menu still shows the latest 20

### Fixed

- **Temporary file isolation**: videos sharing a file name with different extensions (such as `h264-aac.avi` and `h264-aac.mkv`) now keep separate project, subtitle, recognition, waveform, proxy and cache data, with no cross-use; the default export folder is likewise separated by full file name
- **Legacy data migration**: opening older project data prompts to migrate (Migrate and Open / Cancel); Cancel leaves files untouched, and a failed migration can be retried

## [1.2.0] - 2026-12-19

Build: `b7` (macOS / Windows)

### Added

- **Audio scrubbing**: dragging the timeline, waveform or playhead plays tape-style varispeed audio at the corresponding position, supporting reverse playback and pitch-shifted speed; frame stepping, wheel scrolling, rewind / fast-forward, timecode and arrow-key stepping play short clips that cross intervals; dragging during playback pauses temporarily and resumes after release and seek
- **Zoom navigation**: the timeline and waveform add a floating zoom bar, mini track and zoom popover, supporting preset zoom levels, reset to fit, adaptive zoom and locating the playhead
- **Fixed playhead**: after zooming in, hold the playhead to drag the tracks, with the timeline and waveform scrolling in sync and the playhead staying at its screen position on both sides
- Audio scrubbing toggle (left of the volume control in the control bar and in Settings), on by default, state persisted

### Improved

- After zooming the timeline, ticks vary with the time interval and scroll hints appear at both ends; the playhead no longer sticks to the edge when off-screen; the Windows playhead line is now a rounded capsule
- Normal wheel scrolling over the waveform now steps video by step-size levels, `Shift + scroll` pans the waveform, `Ctrl / ⌘ + scroll` zooms
- Waveform zoom and positioning align to the actual audio duration and start offset, matching speech more precisely
- Subtitle recognition settings "Advanced options" layout and interaction redone: click the title to expand, descriptions and labels aligned; on Windows the expanded section scrolls into view automatically
- Zoom popover always aligns to the zoom bar, no more left-right jitter when toggling between 1× and zoomed (Windows)
- Playback speed resets to 1× after switching videos or reopening the app

### Fixed

- Subtitle recognition now splits sentences at silent pauses by default, avoiding merging the gap between two utterances into one sentence; "Advanced options" in Settings can disable this or adjust the end-of-sentence silence duration (300–5000 ms, default 800 ms); cloud recognition enables the built-in sensitive-word filter by default
- Rare issue in speed playback on macOS where pausing and resuming with Space left only audio playing while the picture and progress froze
- Rare issue on macOS where clicking the middle reset button to fit the view made the next zoom click unresponsive

## [1.1.1] - 2026-12-12

Build: `b6` (macOS / Windows)

### Added

- After export, a "Delete source files" option can be checked to clean up source footage, only offered for full-length export that includes video
- Playback speed adds a 1.25× option
- Video info adds video bitrate and audio bitrate
- System menu fills in "Playback", "View" and other menus, making common actions accessible from the menu

### Improved

- Export completion page and export progress redesigned, with clearer settlement details, size saved and encoding info
- Welcome page, hint bars, waveform, group dialog and "Specs" menu unified
- Waveform dragging and wheel stepping more responsive

### Fixed

- Popovers no longer pass clicks through to the interface behind them, and main-window buttons no longer flicker when opening dialogs or popovers (Windows)
- Step-size menu no longer shows raw copy keys; the system menu no longer disappears after opening a video (Windows)
- Shortcuts and menus no longer respond while export, failure, overwrite or proxy overlays are shown (macOS)

## [1.1.0] - 2026-12-09

Build: `b5` (macOS / Windows)

### Added

- VShunt cloud subtitle recognition, with no need to apply for a Volcengine account or configure object storage
- Unified pre-export check: resolution, frame rate, hardware encoding, quality and color format, file size and preset availability; items that need adjustment can be fixed in place and then continue
- "My presets": save, edit, rename, import and export common export configurations and set them as default; built-in presets can be shown or hidden as needed
- Recognition settings add an audio quality level; Settings adds "Feedback & suggestions"

### Improved

- Unified styling for buttons, inputs, checkboxes and menus, with a clearer action hierarchy
- Segment rename starts empty, typing replaces the name
- Settings became a separate window (macOS); export menu grouped more clearly (Windows)

### Fixed

- Scrolling unresponsive in parts of the top or middle of the player (macOS)
- Clicks passing through to the editing area behind dialogs (Windows)
- Export menu offset at the window edge and partially cut off (Windows)
- Brief stutter when opening export parameters due to hardware encoding detection (Windows)

## [1.0.3] - 2026-11-27

Build: `b4` (macOS / Windows)

### Improved

- Segment list redesigned: adaptive width, fixed action button positions, preview of results before removing cut points or merging segments, available duration stats added to the header
- Subtitle panel redesigned: actions organized by state; with no subtitles, directly offers recognition, import and manual recognition paths
- Unified interface colors and hierarchy; search box and header buttons lose the extra gray background
- Step-by-step Volcengine configuration guide and field mapping added
- Click the group letter color swatch in export archiving to change color; trial-expired page download entry unified to the official website

## [1.0.2] - 2026-11-25

Build: `b3` (macOS / Windows)

### Added

- Segment groups: 26 groups A–Z, colored letter capsules, configurable group colors and export folder names
- Confirm export settings before export, supporting export by group and archiving by spec, with real-time preview of the folder tree and file count

### Improved

- Spec folder naming and folder-name validation, blocking illegal characters and Windows reserved names, so projects transfer across platforms
- Segment list and quick-cut panel switched to single-click jump, single-click name to rename (macOS)

### Fixed

- Segment list no longer jumps back to the top after renaming, discarding or changing export settings; missing remove-cut-point entries added to the segment list and subtitle list (Windows)

## [1.0.1] - 2026-11-24

Build: `b2` (macOS / Windows)

### Improved

- Timeline and waveform support two-finger pan, pinch zoom, auto-pan at edges and playhead follow; the waveform renders more clearly and stays sharp when zoomed
- A row of common action buttons added below the timeline; quick-cut panel re-laid out; dense cut points collapse into small ticks automatically
- Export completion shows the savings ratio and size; single-segment export no longer shows a meaningless savings ratio
- Video info adds color space, bit depth and file size

### Fixed

- Some phone / camera footage didn't advance frame by frame
- Rare crash when undoing and redoing repeatedly (macOS)
- No longer falsely reports update check failure when the network is unavailable
- Keychain authorization no longer prompts repeatedly after reinstalling or switching builds (macOS)

## [1.0.0] - 2026-11-18

Build: `b1` (macOS / Windows)

### Added

- First official release: lossless editing (master source copy), press `X` to split, route per segment (source copy / six scene presets / custom spec / audio only / discard)
- Presets and templates, custom ffmpeg arguments and pre-export command preview
- Subtitle recognition: Doubao cloud recognition and on-device system recognition (Apple Speech), supporting SRT / VTT / JSON import
- Batch proxy generation and batch subtitle recognition
- Customizable shortcuts, light and dark appearance, five UI languages

[1.2.1]: https://github.com/timehijack/VShunt/releases/tag/v1.2.1
[1.2.0]: https://github.com/timehijack/VShunt/releases/tag/v1.2.0
[1.1.1]: https://github.com/timehijack/VShunt/releases/tag/v1.1.1
[1.1.0]: https://github.com/timehijack/VShunt/releases/tag/v1.1.0
[1.0.3]: https://github.com/timehijack/VShunt/releases/tag/v1.0.3
[1.0.2]: https://github.com/timehijack/VShunt/releases/tag/v1.0.2
[1.0.1]: https://github.com/timehijack/VShunt/releases/tag/v1.0.1
[1.0.0]: https://github.com/timehijack/VShunt/releases/tag/v1.0.0
