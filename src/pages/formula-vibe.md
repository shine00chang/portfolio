# Vibrations and Electrical Enclosures
*With worked example of BFR MK12 high-voltage electrical enclosure*

*I'm still working on this page.*

## Protecting the Boards: Modeling
The main concern for PCBs with vibration is surface mounted devices shearing off with the board flexture and displacement.
Let Z be the displacement amplitude in inches, Steinberg's emprical formula for the allowable 3-sigma displacement is

```
Z_allowable = 0.00022 B / (C h sqrtL)
```
Where<br>
`B` is the length parallel to the long edge of the component,<br>
`L` is the length of the component,<br> 
`H` is the board thickness,<br>
`C` is the package constant (0.75 < C < 2.25)

This can be taken as the deflection limit.

The displacement under operation can be estimated with Miles' equation.
Let `G_in(f)` be the acceleration of the system at frequency `f`, `G_RMS` be the RMS frequency over the broadband random excitation,
`f_board` be the natural frequency of the board, and `fn` be the natural frequency of the mount.

Mile's equation claims:
```
G_RMS = sqrt( 0.5 * pi * f_n * Q * G_in(f_n) )

Z_RMS = 9.81 * G_RMS / ( 2pi * f_board )^2
```

Quick note on the intuition:
Strictly, G_RMS is the integral of G_in(fn) times the "transmitability" squared over the frequency range. 
However, for a lightly damped resonator like a panel, the transmittability is low for ranges outside of its passband (around fn)
Miles' equation is an approximation of the integral evaluated around the pass band, where transmission ~ Q.

[Miles' Equation Notes](https://www.vibrationdata.com/tutorials/Simmons_MilesEquation.pdf)

The natural frequency of the board can be found by modeling the board as a simple plate of FR4.

We then take `Z_3sig = 3 * Z_RMS` then compare this with `Z_allowable`.

## Protecting the Boards: Designing
Assuming the board is not in our design space, the parameter to change is mounting strategy.

Note the factors on `Z_RMS`: `Q^0.5`, `G_in(fn)^0.5`, and `fn^-1.5`.

What can we do to modify these factors? Intuitively, an idea would be to add dampeners on the fixture of the board, but how can we numerically model their effects?

If we consider the "system" to include these new mounts, we can qualitatively say the rigidity of the mount will affect fn,
specifically, *higher rigidity will cause higher fn*, decreasing `Z_RMS`.
Similarly, a higher damping ratio will reduce the Q factor, also helping decrease `Z_RMS`. However, finding these changes quantitatively is difficult.

Instead, if we consider the board to be one system, and the mounts its own system, on which the board system is fixed to, 
then we can analyze this in the perspective of the mounts changing `G_in(f)`, more specifically, `G_in(f) = H(f)^2 * G_in_0(f)` 
where `H(f)` is the transfer function of the mount and `G_in_0(f)` is the system input acceleration spectra.

So if the mounts are a low-pass system where the cutoff frequency `fc` is lower than `fn`, then `G_in(fn)` will be small and `Z_RMS` will decrease.

Upon inspection, we note that under the Miles' assumption, we really only need the attenuation of the mount at `fn_board`. 
Still, identifying the exact attenuation at a specific frequency is not easy, but datasheets for elastomer materials often come with spring factor and damping factor, 
from which we can model the mount as a spring-mass-damper, and an attenuation can be found.

This can then be used to select the right elastomer to put under the mount.

## The Box
### Initial remark, about boards
If the internals are isolated from the enclosure itself, the enclosure could be rigidly bonded to the chassis and that would be fine.

To avoid the problem of making many elastomer mounts for each component, it is possible to make a mount for the enclosure as a whole to isolate it from the chassis,
from which mounting rigidly to the enclosure would not have a problem. This does involve though, finding the *minimum* natural frequency of all the relevant boards, and
designing off of that, and the mass of the whole enclousre. But, for sensibly-sized boards, this should not be a problem.

### The structures problem 
With the boards' vibe concerns out of the way, we turn our attention to the structure.

The problem statement is to avoid excessive vibration at the operating frequencies. 

"Excessive" vibration can be defined to be vibrational stress exceeding the endurance limit of the material.
Operating frequencies refers to general road vibration parameters, but more importantly engine or motor frequencies. 
In the case of our EV car, this frequency should be no more than 150Hz.

Since the relevant materials are usually pretty stiff, meaning high Q factor, we can reduce this to a natural frequency placement problem,
where we aim to place `fn` at at least 1.5x `f_in`.

The truest method would be to use FEM to find `fn`, however for simple geometries like flat panels, there are analytical ways to arrive at `fn`.

Relevant to BFR are:
fixed-fixed-fixed-fixed plate [ref](https://www.vibrationdata.com/tutorials/fixed_fixed_fixed_fixed_plate.pdf):
```
fn = lambda / (2pi a^2) sqrt (D / rho)
# lambda is tabulated over a/b (see ref), approximatable with
lambda = -0.426 (a/b)^3 + 27.3 (a/b)^2 - 16.9 (a/b) + 26.1
```
fixed-free-free-free plate:
```
fn <= (0.583 / a^2) sqrt (D / (rho h))
```
fixed-free-fixed-free plate:
```
fn = 0.5 pi sqrt( D/ (rho h) ) ( 1/a^2 + 1/b^2 )
```
where:
```
D = E h^3 / (12 (1-v^2))
```

we can then solve for thickness `h` that passes our `fn` criterion.

A thorough compilation of vibration analysis for rectangular plates can be found on [vibrationdata.com](https://www.vibrationdata.com/)

## Worked Example: BFR Mk.12 HV Enclosure
Below is the Mk.12 enclosure's general construction.

**Image**

The seams of the walls are welded together, but the joint between the bottom face and the walls are not, they are held rigid via screws onto bent tabs.
The lid is secured via bolts on each corner, however note the bent flanges.

The bottom plate is mandated to be 0.1" thick per rules (since it is considered as the battery container),
our design scope are the four walls and the top lid.

The walls is best modeled as a fixed-fixed-fixed-free plate. The welded, 90-degree feature makes those edges stiff relative to the plate body,
and so we can consider these edges as "fixed"

The lid is best modeled as a fixed-fixed-fixed-fixed plate, for the same reason above.

The natural frequency `fn` of the walls and and lid can be trivially found through the results above.

Before we perform the calculation, we must first identify the operating vibration frequency distribution of the car.
Automotive vibrations can be referenced from **ISO-16750-3**, however these are for consumer, road-going cars, 
not necessarily single-seater race cars. Accelerometer data would be highly helpful here, though this is not available to me at the time of writing.

For our purposes, I'm going to place the frequency at 150Hz.

For aluminum 5052-H32, taking parameters:
```
fn = 150 [Hz]
a = 0.3  [m]
b = 0.46 [m]
E = 70.3 [GPa]
rho = 2670 [kg/m^3]
v = 0.33

lambda = ~57

fn = lambda / (2pi a^2) h sqrt(E / ( 12 rho (1-v^2) ))
h = fn 2pi a^2 / (lambda sqrt(E / ( 12 rho (1-v^2) )))
h = fn / lambda * 7.42 * 1e-4
h = 2 [mm]
```

Moving on to the board mounting.
The board is `h = 1.6mm` thick and its longest edge is `B = 200mm`.
The largest package we'll assume is `L = 20mm` and lets assume position factor `r = 1` and package factor `C = 2`. 
Using Steinberg's emprical limit (in mm)
`
Z_allowable = 0.0282 * 200 / (2 * 1 * 1.6 * sqrt(20))
Z_allowable = 0.39 mm
`
We also need the natural frequency of the board. We consider it as a fix-free-fix-free plate.
```
E = 18 [GPa]
v = 0.15
h = 1.6 [mm]
a = 200 [mm]
b = 200 [mm]
rho = 1850 [kg/m3]

D = E h^3 / (12 (1-v^2))
D = 6.29 [Nm]

f_board = 0.5 pi sqrt( D/ (rho h) ) ( 1/a^2 + 1/b^2 )
f_board = 114Hz
```

Then we use this to find the allowable `G_RMS` post-mounts.
Note that we take Z_allowable / 3 since allowable should be compared with the 3-sigma deflection
`
G_RMS = Z_allowable / 3 (2pi * f_board) / 9.81
`


I will claim the highest frequency operation to be from the motor, which at its peak of 6000 RPM would mean 100Hz rotation.
To claim that the highest frequency produced by the motor is the frequency of is rotation is also suspicious.
In actuality, the EMRAX228 is a 18-coil axial flux motor, so strictly speaking, there should be a 1800Hz vibration from each step of the motor.
I am going to claim that this is insignificant, and that the mechanical vibration is caused by eccentricity and asymmetry in the construction, 
meaning the key frequency is the 100Hz vibration.


