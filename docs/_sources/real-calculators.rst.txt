Real calculators
================

**Real calculator** in the calculator panel's model menu, or **File → Connect a calculator…**,
opens one popup that lists every way TIde can reach a calculator, whatever the cable.

With **Real calculator** chosen, TIde also connects by itself: a calculator plugged in over USB, or
the serial port you connected to last time. It never tries other serial ports by itself. Disconnect
stops it until you connect again, and the popup's "Connect by itself" box turns it off. When a cable
is pulled out, TIde lets go of it, so plugging in the same or another device works without
restarting.

Over a serial cable to a TI-83 Plus, TI-84 Plus or TI-73, TIde asks the calculator every few seconds
how it is, and the panel says so: **connected**, **a program, app or menu is open on it** (it
answers "busy"), or **not answering**. A calculator that is off, or defragmenting its archive,
doesn't answer; TIde can't tell those two apart. When a program goes to the archive, TIde waits up
to 90 seconds for the defragmenting to finish, and says to press Enter if the calculator asks
"Garbage collect?". It doesn't ask while it is sending something itself.

.. list-table::
   :header-rows: 1
   :widths: 25 40 35

   * - Cable
     - Calculators
     - Through
   * - USB
     - TI-84 Plus CE, 84 Plus, 83 Premium CE and others with a USB port
     - TILP's libraries (WebTILP)
   * - SilverLink
     - Calculators with the round 2.5 mm link port
     - TILP's libraries (WebTILP)
   * - TI-Graph Link (serial)
     - TI-84 Plus, 84 Plus SE, 83 Plus, 83 Plus SE, 83, 82, 73
     - TIde's own serial link

.. note::

   On Windows, USB needs the WinUSB driver for the calculator or cable: install it with
   `Zadig <https://zadig.akeo.ie>`_, as for TILP.

Serial cables
-------------

- **It finds them:** leave a serial port's calculator on **Find out**, and TIde asks it which it is.
  **Find my calculator** tries every serial port.
- **It runs programs:** Run sends the program and starts it, pressing the calculator's keys over the
  cable. (Not on the TI-82, which can't be controlled over the cable.)
- **It recovers:** a send that gets no answer is tried again, and a damaged packet is asked for again.

The TI-84 Evo
-------------

TIde recognizes a TI-84 Evo over USB, but can't send to it yet, as its link protocol isn't published.
Use TI Connect Evo until then. TI-Python help comes from the CE Languages extension.

The community's rEvolt project has announced a homebrew toolkit for the Evo, with a browser installer, a
C/C++ SDK and an emulator called Lamarck, but hasn't released it yet. TIde doesn't support those yet. See
the `announcement <https://www.cemetech.net/forum/viewtopic.php?t=21708>`_ and the project's
`GitHub <https://github.com/Evo-Programming>`_.
