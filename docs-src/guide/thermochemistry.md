# Thermochemistry and conformers

The **Energies** part of the Analysis tab sets how free energies are worked out. The Energy Table, the profile and the SI all use these settings.

## Free-energy corrections

- **Quasi-harmonic corrections**: Grimme qRRHO or Truhlar entropy, and Head-Gordon enthalpy, which stop low frequencies from inflating the entropy.
- **Frequency scaling** and **temperature**.
- **Standard state**: from 1 atm to 1 M, or to any concentration, set per structure (for example a solvent used as a reagent).

## Composite energies

A frequency job `name.log` and a single point `name_sp.log` are paired: the free-energy correction from the first is added to the electronic energy of the second.

## Conformers

Conformers of one species are combined by:

- **Boltzmann weighting**,
- the **lowest** member, or
- the **ensemble free energy**.

## Energetic span

The Kozuch–Shaik energetic span model gives the TOF, the TOF-determining transition state and intermediate (TDTS / TDI) and the degree of TOF control of each state.
