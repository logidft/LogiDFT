# Analysing log files

The **Analyse** workspace turns Gaussian and ORCA output into tables, a reaction energy profile, 3D structures and the DFT section of an SI.

## Adding files

- Drop log files on the page, or use **Add Log Files** (<kbd>Ctrl</kbd>+<kbd>O</kbd>).
- Reads Gaussian `.log` / `.out`, ORCA `.out` and ORCA `.hess` files.
- A frequency job `name.log` and a single point `name_sp.log` are paired into one composite energy.

## The tabs

| Tab | Contents |
| --- | --- |
| **Files** | Files read, job types and problems. Reorder or remove files. |
| **Analysis** | Thermochemistry, jobs, properties, tools and exports. See [Thermochemistry and conformers](./thermochemistry) and [Properties, paths and tools](./analysis-tools). |
| **Structures** | Each optimized structure in 3D, in the white *Publication* style used for SI pictures. |
| **Energy Table** | Electronic and free energies, corrections and relative energies. Set the **Reference** structure (ΔG = 0) and **Unit** (kcal/mol, kJ/mol, eV) in the header. |
| **Energy Profile** | The reaction energy profile; set its look from **Style** in the header. See [The energy profile](./profile). |
| **SI** | Energies, imaginary frequencies, Cartesian coordinates and a picture of each structure; download as Word or PDF. |

## Saving

**Save Project** (<kbd>Ctrl</kbd>+<kbd>S</kbd>) writes a `.logidft` file with the files and settings, to reopen later.

## Job health check

The Analysis tab flags imaginary frequencies, abnormal terminations, spin contamination and mixed levels of theory.
