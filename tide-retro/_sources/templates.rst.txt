Project and file templates
==========================

New projects and files are made from templates. The built-in ones are in ``src/tiDE/Templates``;
your own go in the **Templates** folder of the tiDE folder (usually in My Documents).

Built-in project templates
--------------------------

.. list-table::
   :header-rows: 1
   :widths: 25 75

   * - Template
     - For
   * - ``nostub``
     - A program run from the home screen with ``Asm(``
   * - ``Application``
     - A TI-83+ family application
   * - ``OS``
     - An operating system
   * - ``ion``, ``mirageos``
     - Programs for the Ion and MirageOS shells
   * - ``dcs7``, ``dcs7se``, ``dcs7ap``, ``dcs7basic``
     - DoorsCS7 programs, SE programs, applications and BASIC libraries
   * - ``axe``
     - Axe Parser programs
   * - ``tibasic``
     - TI-BASIC programs
   * - ``c``
     - C projects (TI-Nspire)

File templates (``.tideft``) are ``z80code``, ``z80include``, ``ccode``, ``cheader`` and ``axecode``.

Template format
---------------

A project template is an XML ``.tidet`` file. This is the Nostub template:

.. code-block:: xml

   <ProjectTemplate Name="Nostub" Language="z80" Icon="nostub.png" Type="8xp"
       Category="TI-83/84+ (SE) Assembly"
       Description="A program run from the homescreen, using Asm(">
     <SupportedModels>
       <SupportedModel>TI83P</SupportedModel>
       <SupportedModel>TI83PSE</SupportedModel>
       <SupportedModel>TI84P</SupportedModel>
       <SupportedModel>TI84PSE</SupportedModel>
       <SelectedModel>TI83P</SelectedModel>
     </SupportedModels>
     <Dependencies></Dependencies>
     <Files>
       <File Name="{Name}.asm" Open="true" Focus="true">
         <Content><![CDATA[nolist
   include "ti83plus.inc"
   list

   org $9D93
   db $BB, $6D
   Start:

       ret]]></Content>
       </File>
       <File Name="ti83plus.inc" External="true" Exclude="true" />
     </Files>
   </ProjectTemplate>

``ProjectTemplate`` attributes
   ``Name`` (required): shown in the New Project dialog. ``Language`` (required): ``z80`` or ``C``.
   ``Type`` (required): the output file type, such as ``8xp``. ``Icon``: an ``.ico``, ``.png`` or
   ``.bmp`` beside the template. ``Category`` and ``Description``: how it is listed.

``SupportedModels``
   Required, with at least one ``SupportedModel`` and a ``SelectedModel``, which picks the emulator
   used to run the project.

``Dependencies``
   Files, beside the template, sent to the emulator before the project runs.

``Files``
   The files created. ``{Name}`` is the project's name; ``Open`` and ``Focus`` open and select a file;
   ``External`` refers to a file beside the template instead of embedding it; ``Exclude`` keeps it
   out of the build.
