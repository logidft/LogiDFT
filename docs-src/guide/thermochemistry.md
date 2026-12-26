# Thermochemistry and conformers

The **Energies** part of the Analysis tab sets how free energies are worked out, for the Energy Table, profile and SI.

## Free-energy corrections

- **Quasi-harmonic corrections**: Grimme qRRHO or Truhlar entropy, and Head-Gordon enthalpy, so low frequencies do not inflate the entropy.
- **Frequency scaling** and **temperature**.
- **Standard state**: 1 atm to 1 M, or any concentration per structure (e.g. a solvent used as a reagent).

## Composite energies

`name.log` (frequency) and `name_sp.log` (single point) are paired: the first's free-energy correction is added to the second's electronic energy.

## Conformers

Combine conformers of one species by **Boltzmann weighting**, the **lowest** member or the **ensemble free energy**.

## Energetic span

The Kozuch–Shaik model gives the TOF, the TOF-determining transition state and intermediate (TDTS / TDI) and each state's degree of TOF control.
