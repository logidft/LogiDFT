---
title: Team
sidebar: false
aside: false
prev: false
next: false
---

# Team

<p class="ld-lead">LogiDFT is built by synthetic chemists, for synthetic chemists.</p>

<div class="ld-team">
  <div class="ld-prof">
    <img src="/members/tusharsingha.jpeg" alt="Tushar Singha" width="120" height="120">
    <p class="ld-contrib">Developer</p>
    <p class="ld-name">Tushar Singha</p>
    <p class="ld-role">Indian Institute of Science (IISc)</p>
    <p class="ld-links">
      <a href="https://scholar.google.com/citations?user=_lpZUwwAAAAJ&amp;hl=en" target="_blank" rel="noopener">Google Scholar</a>
      <a href="https://orcid.org/0000-0002-9424-6460" target="_blank" rel="noopener">ORCID</a>
      <a href="https://www.linkedin.com/in/tushraa" target="_blank" rel="noopener">LinkedIn</a>
      <a href="https://github.com/logidft/LogiDFT" target="_blank" rel="noopener">GitHub</a>
      <a href="mailto:tushraas@iisc.ac.in">Email</a>
    </p>
  </div>
  <div class="ld-prof">
    <img src="/members/binadas.jpeg" alt="Bina Das" width="120" height="120">
    <p class="ld-contrib">Idea of the SI Writer</p>
    <p class="ld-name">Bina Das</p>
    <p class="ld-role">Indian Institute of Science (IISc)</p>
    <p class="ld-links">
      <a href="https://scholar.google.com/citations?user=pLssSncAAAAJ&amp;hl=en" target="_blank" rel="noopener">Google Scholar</a>
      <a href="https://orcid.org/0009-0007-2414-7313" target="_blank" rel="noopener">ORCID</a>
      <a href="mailto:binadas@iisc.ac.in">Email</a>
    </p>
  </div>
</div>

We are synthetic organic chemists. Alongside our research we build tools that make the everyday work easier.

## Why we built LogiDFT

As organic chemists, a lot of our time went into jobs that had little to do with chemistry. After the experiments and the calculations came the paperwork. We copied energies and coordinates out of Gaussian and ORCA log files, built energy tables and reaction profiles by hand, and wrote input files one by one. Then we formatted characterization data, checked HRMS values, and arranged spectra and links for the Supporting Information. Each of these jobs is simple, but together they took hours. They were also easy to get wrong.

We built LogiDFT to make these jobs easy for organic chemists. It reads your log files and gives you the numbers, the profile and the structures. It builds input files from a sketch. It writes and checks the Supporting Information, so you can spend your time on the chemistry.

LogiDFT is free for academic and industry research. Everything runs in your browser, and your files are never uploaded.

## Get in touch

Suggestions, bug reports and ideas are welcome. If you would like to join the team, or you have an idea for LogiDFT, we would love to hear from you. Write to us by [email](mailto:tushraas@iisc.ac.in), or [open an issue](https://github.com/logidft/LogiDFT/issues) on GitHub.

<style>
.ld-lead { color: var(--vp-c-text-2); font-size: 16px; margin: 6px 0 22px; }
.ld-team { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin: 0 0 30px; }
.ld-prof { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 20px 20px 22px; border-radius: 16px; background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); transition: border-color .25s ease, transform .25s ease; }
.ld-prof:hover { border-color: var(--vp-c-brand-1); transform: translateY(-3px); }
.ld-prof img { width: 104px; height: 104px; border-radius: 50%; object-fit: cover; margin-bottom: 10px; box-shadow: 0 3px 14px rgba(0,0,0,.2); }
.ld-prof p { margin: 0; }
.ld-prof .ld-contrib { display: inline-block; margin-bottom: 4px; padding: 2px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--vp-c-brand-1); background: var(--vp-c-brand-soft); }
.ld-prof .ld-name { font-size: 19px; font-weight: 700; line-height: 1.25; }
.ld-prof .ld-role { margin-top: 2px; color: var(--vp-c-text-2); font-size: 13.5px; line-height: 1.45; }
.ld-prof .ld-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; margin-top: 10px; }
.ld-prof .ld-links a { padding: 3px 12px; border-radius: 999px; border: 1px solid var(--vp-c-divider); font-size: 13px; font-weight: 500; text-decoration: none; }
.ld-prof .ld-links a:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
@media (max-width: 640px) { .ld-team { grid-template-columns: 1fr; } }
</style>
