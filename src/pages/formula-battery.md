# Formula SAE EV Powertrain Sizing


## Problem Statement 

We want to know the optimal powertrain design.
I say "design" as in high-level choices, like pack config and cell selection. 
Let's just assume that any cell we want to use, we can find a feasible physical arrangement for them. LOL.

Often we are told to "start with requirements," and while that is convenient in its stability, its rigidity also makes it so that
tradeoffs aren't properly analyzed.
Instead, I propose that we instead name all the axes of "performance" that we want to consider.
From there, certain axes have strict "requirements," such as hitting 80kW for example.
But some axes cannot be constrained this simply.
For example, weight and capacity are optimally always the lowest they can be, 
but these two are coupled and the solution to the tradeoff is not obvious.

Lets formalize the process of design selection before we continue. 

## Modeling the modeling

I always consider design as a two-part problem. Your design's performance is always deterministic from your design parameter selection.
Assuming performance and parameters can be quantified, we say **performance is some function F(X) -> Y**. 
We note that the parameter X is a N-dimensional vector. Similarly, the performance output Y is a M-dimensional vector.

In more common terms, this function F is our "simulator," it tells us how some combination will perform.
Half of the design problem is formulating this function, to the highest resolution and accuracy.

The first half tells us what tradeoffs are possible, and quantifies them. It doesn't answer *which* tradeoff is optimal.
That is, from the set of possible performances Set_Y, we need tofind the most "ideal" performance.
We do this formally by **defining another function G(Y) -> Z, where Z is a single, scalar "score."**
Essentially, this is a score function that tells us how good some performance is.

Putting these two together, `H(X) = F(G(X)) -> Z` becomes a N to 1 axes function that tells us how good some combination of choices is.
Assuming F and G are accurate, if we can optimize this function H, then we can say with certainty we have the "best" design.
The naive solution to this problem is to brute-force try every combination of X that we can do, and find the maximum from that meshgrid.
I call this the **search** step.

Of course, I say all this not to trivialize finding the functions F and G (more F than G honestly),
but to explain the formalization of the problem.

In the case of formula SAE powertrain work, our main concern is really endurance and endurance score.
As long as we can hit the maximum 80kW and stay light, there's not much we can do to help the other events.
So, G is actually just the endurance score function.

F is a lot more complicated.
We have to first find car properties from the parameters, then combine it with our driving pace to figure out how fast and how much energy we'll really consume.
Only with those two numbers can we find the score.
So as it turns out, driving pace is part of our parameter space.

Before modeling, we first identify the input and intermediate axes.

```mermaid
flowchart LR
  design[Design Parameters] --> PT[Powertrain]
  driver[Driver Pace] --> sim
  subgraph F
  car -->sim[Lap Simulation]
  PT -->sim
  track -->sim 
  sim -->lap[Lap]
  end
  lap -->performance[Performance]
  performance -->|G| score[Score]
```

## Return to Problem Statement

Now that we have a better mental model of how this is going to go, we can start naming the relevant metrics.
With the list, we can then begin to think about how we can transform one into the other via math and simulation.

Design Parameters (Input):
- S-count
- P-count
- Cell Capacity
- Cell Max Discharge Amperage
- Cell Max Charge Amperage
- Cell Weight
- Cell DCIR

Performance Metrics (Output): 
- Endurance Score

Car Properties (Intermediate):
- Traction Limit (Strictly speaking, a GGV curve. I justed assumed an oval)
- Drag Coefficient
- Drivetrain Efficiency
- Weight
- Drive Ratio
- Rolling Resistance

Powertrain Properties (Intermediate):
- Peak Power
- Peak Regeneration Power
- Pack IR
- Capacity
- Weight

Pace Properties (Intermediate):
- Max Brake Gs
- Max Accel Gs
- Max speed
- Max Regen*

*Using max regen is obviously optimal, but our team has some problems with getting regen to work properly, along with EMI problems.
So its utilization is something that isn't clear, and our dependence on it should be analyzed too.

Lap Properties (Outputs, but not captured by G(Y). Still consequential):
- RMS current (conductor sizing)
- Energy consumed
- Pack heat (cooling sizing)
- Motor heat
- Inverter heat

## Function F

Recall the flow chart in the second section. 
Each arrow is essentially a transform from one vector to another. 
I'll explain each and how I implemented it.


### Parameters to Powertrain
This is a pretty simple mapping

- Peak Power: `(V_OCV - I x R_pack) x I`
- Peak Regeneration Power: P * Cell Charge Current * S * Cell Voltage (inefficiencies should not be applied here)
- Capacity: S x P x Cell capacity
- Pack IR: S x P x DCIR
- Weight: S x P x Cell Weight + Container Mass (historically ~13lb) + Electronics Enclosure Mass (~5lb)

Peak power has the problem of accounting for voltage drop at high current, we've called this "voltage sag."
For our purposes, we model the cell as a voltage source and a resistor with its DCIR. 
The cell engineers will tell you there are more advanced models for it, such as 1RC or 2RC.
Read up on those if you are interested! We will stick to DCIR for our uses, since it is more conservative.

Essentially, `P_output = (V_OCV - I x R_pack) x I` where V_OCV = S x Cell voltage, I = P x Cell Discharge Current.
OCV means open-circuit voltage. 


### Car, Powertrain, Track, Pace to Lap. "Lapsim"

Car properties are grabbed from other subteams' analysis. We'll trust them.
Track is just the endurance track, which is *generally* constant year-to-year.
How you digitize a track is up to the Lapsim implementation. 

This is the bulk of the work. We are essentially simulating a driver, car, in a lap.
This is obviously a HIGHLY complicated simulation,
and there are BIG pieces of software out there that tries to do this as perfectly as possible.
We don't want to use driving sims because we want to simulate the driver as well.
Otherwise, if we want to search 100 points we'll need our driver to drive 100 times! and at different, quantifiable paces.
There are software that finds the "optimal" lap for some parameters, one such is "Optimum Lap" by OptimumG.
But it can't be driven headlessly via CLI or API, and as far as I know the algorithm is fairly simple.
Let's discuss how its implemented.

**Lapsim**:
```mermaid
flowchart LR
    track["Track:<br/>Points[i]"]-->race["Racing Line:<br/>Curvature[i]<br/>Length[i]"]
    race-->speed["Speed Limit[i]<br/>Distance Between[i]"]
    speed-->|time stepping|output["Position(t)<br/>Speed(t)<br/>Acceleration(t)"]
```

**Track Sim:**
- Given track geometry and tire ellipse, find racing line. Non trivial, notes below.
- Given racing line, find maximum longitudinal speed via instantenous curvature and lateral acceleration limit.
- Time-step over track,
  - At each instance, determine maximum longitudinal acceleration where all following speed limits are satisfiable. 
  - i.e. at point i, there is enough braking distance to slow down to point i+1's limit, and that at this speed, it can slow down to point i+2's limit, etc.
- Finally, we have a time series of distance, speed, acceleration (x, x', x'').

**Racing Line**:
- This part makes or breaks the whole simulator. There is a lot of correlation work that needs to be done between this and the other.
- I'm not a driver, FYI
- Lets section the track into "straights" and "turns", storing their length, radius, and turn direction.
- **If there is a straight-turn-straight section, we should enter wide and exit wide**. There are some nuances though
  - If the straight sections aren't long, it'd be impossible to switch from inside to outside. Think like a chicane.
- **If there is a chicane, find the largest radius turns tangent to each other where their ends are tangent to the chicane entry and exit.**
  - I was able to do the math for a symmetrical chicane, but I didn't know how to generalize it to a asymmetric one. I just used AI results for this LOL. The lines looks like they make sense.

<div class="flex w-full items-start" >
<img src="./static/battery-1.png" class="flex-1 min-w-0 h-auto">
<img src="./static/battery-2.png" class="flex-1 min-w-0 h-auto">
</div>


### Lap to Performance
- Given x, x', x'', assuming no scrub and slip, motor torque, RPM and mechanical power can be found trivially.
- From the motor efficiency surface and inverter & transmission efficiencies, we can find the electrical power deployed.
  - The efficienies have to be applied the other way around for regeneration! (negative mechanical power)
- Given electrical power, pack voltage and current can be solved for, assuming the pack as a voltage source and resistor. 
  - `P_output = (V_OCV - I x R_pack) x I`. See *parameters to powertrain*.
- Given power, energy can be integrated.
- Using current and DCIR, pack heat can be found.
- Using motor efficiency, motor heat can be found. Same for inverter.

### Performance to Points
This follows FSAE's formula for endurance score. It's cut up to three sections:
- Laps: How many laps you completed +3 for getting half way. Max 25.
- Lap Time: Lap time normalized to top runner. Max 250.
- Efficiency: Energy over lap time normalized to top runner. Max 100.

## Results & Selection

Todo. Lmao.


## Correlation Efforts

The powertrain model is pretty simple, and the point-mass vehicle simulation is probably okay (Tesla VD engineers recommended this method, and afaik a lot of teams and softwares simulate in this way too.)
The main concern is the racing line generation. Are we driving like a human?

I often joke that I am trying to replace Tyler (our really good driver) with robots :robots:.

In any case, the goal is to make the generated racing line as similar to Tyler's chosen line as possible.
I've asked him to export his Assetto Corsa lap on the endurance track so I can draw them on top of each other to check.

Still working on correlating

## Limitations, Next Steps


## References
- [Polytechnic University at Turin's Paper](https://webthesis.biblio.polito.it/12010/1/tesi.pdf)
