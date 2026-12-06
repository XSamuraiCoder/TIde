The Android and iPhone apps
===========================

TIde on a phone or tablet is the editor and the calculator emulators, laid out for a touch screen.
Install it from :doc:`installation`.

What's different
----------------

- **Menus, not tabs.** The menu bar along the top has File, Edit, View, Run, Calculator and Help.
  The side bar's views (Explorer, Programs, Docs, Extensions) open from **View**, and pick a file to
  close the side bar over the editor again.
- **A bottom bar with two things:** what kind of program is open (such as "Programs · TI-BASIC") and
  the TIde version, which checks for updates when you tap it. Run, Output and the rest are in the
  menus.
- **Projects live in the app.** The phone can't browse its files, so **File → Open folder…** shows
  the projects TIde keeps, with **New project…**. They're kept in the app's own storage. With Android's native toolchain (below) they are real folders
  in the app's data.
- **Calculator ROMs** are stored in the app too: **Calculator** menu, as on the desktop.

What it builds
--------------

TI-BASIC, z80 and eZ80 assembly, and TI-Python build in the app, as in :doc:`web`. C and C++ for the
CE need the CE toolchain, which is a program that runs on the computer:

Android
   The app runs in its native mode, as the desktop does (**File → Native toolchain (restarts TIde)**
   turns it off and on). TIde offers to download its Android build of the CE C/C++ toolchain (about 40 MB, with its own ``make``) the
   first time you build a C project. Files are real files, and builds and the terminal run as on the
   desktop. Source control, Ndless, Luna and USB aren't available.

iPhone and iPad
   There's no native toolchain: iOS doesn't let an app run downloaded programs. Use TIde on a
   computer for C, or build in the cloud and open the result.

Updates
-------

**Settings → Updates** sets the channel: **Stable** or **Nightly** (see :doc:`installation`). TIde
checks when it starts and offers a newer version. On Android you open the downloaded APK, and it
installs over the old one. On iPhone you choose AltStore, SideStore or LiveContainer, which
downloads the IPA from the link and installs it over the old TIde. Your projects stay.

Limits
------

No source control, Recycle Bin, or Ndless and Luna tools (these need a desktop), and no USB or
serial link to a real calculator (see :doc:`real-calculators`). :doc:`web` lists what else only the
desktop app has.
