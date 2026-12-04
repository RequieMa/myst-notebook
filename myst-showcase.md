---
title: MyST Notebook Showcase
subtitle: Executable science in a Markdown file
author: calebx89
source: https://gist.github.com/calebx89/7dab080116f5093b2d60377bed339c94
date: 2026-10-17
kernelspec:
  name: python3
  display_name: Python 3
  language: python
---

# MyST Notebook Showcase

This document combines ordinary **Markdown** with executable code, equations,
cross-references, directives, figures, and structured metadata.

## Admonitions

:::{note}
MyST directives use fenced blocks such as `{note}`, `{warning}`, and `{figure}`.
:::

:::{warning}
Changing a code cell and re-running it will update the results below.
:::

(sec-model)=
## A small mathematical model

Consider a damped oscillation:

$$
y(t) = A e^{-\lambda t}\sin(2\pi f t)
$$ (eq-damped-wave)

where $A$ is the amplitude, $\lambda$ is the decay rate, and $f$ is the
frequency.

Equation {eq}`eq-damped-wave` will be evaluated numerically in the next
section. Notice that this sentence links directly to [](#sec-model).

## Executable code cells

The first cell defines the model parameters:

```{code-cell} python
import numpy as np
import matplotlib.pyplot as plt

amplitude = 2.0
decay_rate = 0.35
frequency = 1.5

t = np.linspace(0, 10, 1_000)
y = amplitude * np.exp(-decay_rate * t) * np.sin(2 * np.pi * frequency * t)

print(f"Samples: {len(t):,}")
print(f"Maximum value: {y.max():.3f}")
print(f"Minimum value: {y.min():.3f}")
```

The next cell produces a notebook output:

```{code-cell} python
:tags: [hide-input]

fig, ax = plt.subplots(figsize=(8, 3.5))

ax.plot(t, y, color="#6f42c1", linewidth=2)
ax.axhline(0, color="black", linewidth=0.7, alpha=0.5)
ax.set(
    title="Damped oscillation",
    xlabel="Time (seconds)",
    ylabel="Amplitude",
)
ax.grid(alpha=0.2)

plt.show()
```

:::{tip}
Use the cell toolbar to execute the code. The `hide-input` tag demonstrates
how source code can be hidden while retaining its output in rendered documents.
:::

(sec-results)=
## Generated results

We can calculate a few summary statistics in another cell:

```{code-cell} python
peak_index = np.argmax(y)

summary = {
    "Peak amplitude": y[peak_index],
    "Peak time": t[peak_index],
    "Final amplitude": y[-1],
}

summary
```

You can link back to the [model section](#sec-model) or directly to the
[results section](#sec-results).

## Tables

| Parameter | Symbol | Value |
|---|:---:|---:|
| Amplitude | $A$ | 2.00 |
| Decay rate | $\lambda$ | 0.35 |
| Frequency | $f$ | 1.50 Hz |

## Quotation and footnote

> The purpose of computing is insight, not numbers.
>
> — Richard Hamming

MyST supports standard Markdown footnotes as well as scientific
cross-references.[^source]

[^source]: This is an example footnote. It can contain links, formatting, and
    multiple lines of text.

## Definition list

MyST Markdown
: A Markdown extension for technical and scientific communication.

Directive
: A fenced block that adds structured content such as notes, figures, or code
  cells.

Role
: An inline construct such as an equation reference: {eq}`eq-damped-wave`.

## Collapsible content

Long derivations can be folded away without leaving MyST syntax. Click the
summary line to expand or collapse it:

:::{dropdown} Derivation: envelope and time constant
The oscillation is bounded by the envelope $A e^{-\lambda t}$, so the amplitude
decays by a factor of $e$ every time constant $\tau = 1/\lambda$ seconds.

For $A = 2$ and $\lambda = 0.35$:

- time constant: $\tau \approx 2.86$ s
- half-life: $t_{1/2} = \ln 2 / \lambda \approx 1.98$ s
- envelope after 5 s: $2 e^{-1.75} \approx 0.35$

The full expression evaluated by the code cells above is
$y(t) = A e^{-\lambda t}\sin(2\pi f t)$.
:::

Add the `:open:` option to start a dropdown expanded — useful when the summary
line itself carries information you want visible at first glance:

:::{dropdown} Already expanded
:open:

This dropdown renders with the native `open` attribute set.
:::

## Checklist

- [x] Rich Markdown
- [x] Executable Python
- [x] Mathematical notation
- [x] Equation and section references
- [x] Admonitions and dropdowns
- [x] Notebook-generated plots
- [ ] Replace the example with your own experiment

---

This single `.md` file can serve as a notebook, technical report, or source for
a larger MyST/Jupyter Book project.
