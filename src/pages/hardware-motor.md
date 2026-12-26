# Axial Flux Motor

I started seeing [people](https://www.youtube.com/watch?v=3bp78Y_Filc) make axial flux motors on my feed, 
so I started looking into what goes into the design and wanted to make one myself.

I'll leave some noteworthy analysis notes and some nuggets I found along the way, 
but I will not hold myself to explaining the underlying science in its closed form.
I don't understand it to that level, nor am I good at explaining.

Analysis code is [here](https://github.com/shine00chang/motor).

### Scope

I did not have a intended application for this motor, but I wanted to do the analysis, and then test it to check my model.
I'll need to make a dynamometer next, but not in the scope of this project.

**Requirements**:

My powersupply is rated for 30V 10A, so I'll target a *300W* input power, *250W* output power.

For safety and being an amateur motor, I'll limit myself to *5000RPM*.

For no particular reason, I decided my target holding torque should be *0.5Nm* at 10A.

### Analysis

First, identify the key design parameters:
- pole & slot count: "winding factor," how much flux leakage from inherent misalignment
- air gap: ideally minimal but fabrication limits
- coil turns: inductance
- wire gauge: joule losses and heat
- steel or air core: making laminations is not easy, maybe I can skip it?
- radius: magnet and coil area
- magnet thickness
- coil thickness: changes inductance

Then, some pretty deterministic design parameters
- backiron thickness: sized to stay under magnetic saturation
- body thickness: sized to resist deflection under gallery axial load from magnet and cores
- bearing: axial load rating
- lamination thickness: Just to prevent eddy current losses. AI says to stay under the "skin depth" of the material, which is a function of magnetic field frequency.

**Some arbitrary choices**:
- Settled on 12 slot 10 pole per AI recommendation. Has a good winding factor at 0.933.
- Limited myself to 3mm air gap.

Below is the transformation process from design parameters to performance and other deterministic parameters.

```mermaid
---
config:
  theme: default
  themeCSS: |
    & {
      background-color: #ffffff;
    }
---
flowchart TD

  Geometry --> FEMM[\FEMM/]
  N --> FEMM
  I[Supply Voltage & Current] --> FEMM
  FEMM --> t_bi[Backiron Thickness]
  FEMM --> psi([Flux Linkage]) 
  FEMM --> L([Inductance]) 
  FEMM --> B_g[average air gap flux]

  psi --> T0{{Holding Torque}}
  I --> T0
  psi --> e([Back EMF])

  e --> T{{Motor Torque Curve}}
  L --> T

  B_g --> Fa{{Axial Force}}

```

This is a N-dimension input, M-dimension output function. There is some subset of outputs that are acceptable to us.
The hexagonal blocks are these M axes. The circular blocks are just intermediate values.
This I call the `sim` step.

My general approach is implement this function, and then generate a n-dimension "meshgrid" of parameters and run it through the function.
Then, just select an option that works out well enough with favorable parameters.
This I call the `search` step.

For this, I also wanted to see the general sensitivty to parameters. I created a `search-post` program to project the outputs over one input axis, and observe the M dimensions' sensitivity.

![](./gallery/motor-4.png)
![](./gallery/motor-5.png)
![](./gallery/motor-6.png)

**Analysis Notes:**

Not a self-contained explanation of the process, but some nuggets that I would find helpful if I were doing it again.

Flux Linkage:
- Flux linkage is the amount of flux passing through one phase's coils.
- Multiplied by the electrical frequency gives you the EMF on the phase.

Back EMF & Torque curve:
- Changing magnetic fields produce an EMF on the conductor, in this case a highly coupled coil.
- At some point this EMF makes it so that the supply voltage is no longer capable of driving the maximum current through the coil.
- Naturally, this reduction in current reduces the torque produced.
- Strictly speaking, the flux linkage will decrease as the coils become less powered, but that would require re-simulating at every current, so I skipped it. I assumed the torque was still proportional to the max flux linkage.
- Also, inductance contributes to this problem as well. Its not a simple sum because the phases are actually 90degrees apart.
- Solving for this current at every RPM produces the torque curve.
- The intercepts then give you the **holding torque** and **free speed**.
- Notes on the math below

Winding Factor:
- Because of mismatched poles and slots, there is always some flux leakage or flux that doesn't perfectly flow from pole to slot back to pole. 
- Worse still, this loss varies with the instantaneous angle of rotor to stator, so it is not something that is captured by static magnetic simulation.
- This flux loss can be captured by a constant factor, which we call the "winding factor."
- This is all I know, I didn't bother learning the deriviation of this, but this is its function as I understand it. It's a function of pole and slots though.

Back EMF Deriviation: 
- Using phasors!
- `V = iR + L di/dt + e_mags`
- `e_mags = d psi/dt`, where psi is the flux linkage. We note,
- `psi = Psi * exp(jwt)`, where `w = p * w_mech` is the electical frequency (poles x rpm). The justification is left to you <3. So,
- `e_mags = jw Psi exp(jwt)`
- `i = j I exp(jwt)`. We note the 90 degree phase between flux linkage and current because torque is generated when the pole of the coils is leading the magnet poles. We note 90 because tangential force is related to sin(phi), and 90 is the maximum. So assembling,
- `V = j IR exp(jwt) + j^2 wIL exp(jwt) + jw Psi exp(jwt)`, trivially,
- `|V|^2 = (IR - wIL)^2 + (wPsi)^2`
- Now we know the total EMF our supply needs to counteract. Knowing our supply peak voltage, we can solve for the max frequency at some current.
- We also note, that torque is a function of current, so we can solve for **max frequency for some torque**. Which gives us the motor curve!

Here is my FEMM setup. Nothing particularly special here.
Do note that pyFEMM is a package that allows you to control FEMM headlessly, which is EXTREMELY helpful for automated analysis.
<img src="./static/motor-7.png" width="400px">



### Selected Parameters
- Radius = 50mm
- Coil thickness = 10mm
- Magnet thickness = 0.125" (cost reasons)
- Lamination thickness = 30 thou (0.35mm is the ideal, but I just used send-cut-send's minimum 1008 Steel thickness)
- Turns = 13
- Air gap = 3mm
- Stator backiron thickness = 3mm
- Rotor backiron thickness = 4mm
- Wire gauge = 18AWG

**Expected Performance:**
- Axial Load = 360 N
- Phase Inductance = 48 uH
- B_g (first coil, no load) = 0.486 T
- Holding torque = 0.56 Nm
- free speed = 4417 RPM 
- Torque derate corner:	4187 RPM

### Design

Nothing special here.
Few things worth noting:
- Two bearings because I'm concerned axial load (which becomes moment at the bearing) will cause the stator and rotor to close the air gap.
- Worried about fits (which may mess up the precious air gap) So I designed the printed parts to not sit flush on its neighboring parts but only have a few points of contact that locates.
- I will rely on adhesives for magnet, coil, and backiron assembly.

<div class="flex w-full items-start" >
<img src="./gallery/motor-1.png" class="flex-1 min-w-0 h-auto">
<img src="./gallery/motor-2.png" class="flex-1 min-w-0 h-auto">
<img src="./gallery/motor-3.png" class="flex-1 min-w-0 h-auto">
</div>


### Build

Still working on building it! Soon:tm:
