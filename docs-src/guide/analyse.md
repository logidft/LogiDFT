# Analysing log files

The **Analyse** workspace reads Gaussian and ORCA output files and turns them into tables, a reaction energy profile, 3D structures and the DFT section of an SI.

## Adding files

- Drop log files on the page, or use **Add log files** (<kbd>Ctrl</kbd>+<kbd>O</kbd>).
- Gaussian `.log` / `.out` and ORCA `.out` files are read; ORCA `.hess` files too.
- A frequency job `name.log` and a single point `name_sp.log` are paired into one composite energy.

## The tabs

| Tab | Contents |
| --- | --- |
| **Files** | The files read, their job types and anything wrong with them. Reorder or remove files here. |
| **Analysis** | Thermochemistry options, jobs, properties, tools and exports. See [Thermochemistry and conformers](./thermochemistry) and [Properties, paths and tools](./analysis-tools). |
| **Structures** | Each optimized structure in 3D, in the white *Publication* style used for SI pictures. |
| **Energy Table** | Electronic and free energies, corrections and relative energies. The **Reference** structure (ΔG = 0) and the energy **Unit** (kcal/mol, kJ/mol, eV) are chosen in the table's header. |
| **Energy Profile** | The reaction energy profile. Its look is set from **Style** in the panel header. See [The energy profile](./profile). |
| **SI** | The DFT part of an SI: energies, imaginary frequencies, Cartesian coordinates and a picture of each structure, with Word and PDF download. |

## Saving

**Save project** (<kbd>Ctrl</kbd>+<kbd>S</kbd>) writes a `.logidft` file with the files and settings, which opens again later.

## Job health check

The Analysis tab flags imaginary frequencies, jobs that did not end normally, spin contamination and structures computed at different levels of theory.
