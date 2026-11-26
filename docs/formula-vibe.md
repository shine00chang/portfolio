<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Shine Chang</title>
  <meta name="description" content="Shine Chang Portfolio">
  
  <!-- Link to your external stylesheet -->
  <link rel="stylesheet" href="output.css">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap" rel="stylesheet">

  <style>
    body{
      font-family: 'Poppins', sans-serif;
    }
  </style>

</head>
<body class="py-8 mx-auto max-w-192 ">

  <!-- Header Section -->
  <header>
    <div class="flex items-center">
      <img src="marisa-down.gif" class="h-24" style="aspect-ratio: 4/3">
      <a href='./index.html'><h1 class="text-3xl font-bold">Shine Chang</h1></a>
      <div class="flex-grow"></div>
      
      <nav class="flex gap-4">
        <a class="nav-btn" href="./formula.html">formula</a>
        <a class="nav-btn" href="./hardware.html">hardware</a>
        <a class="nav-btn" href="./software.html">software</a>
        <a class="nav-btn" href="https://github.com/shine00chang">github</a>
      </nav>
    </div>
    <hr/>
  </header>

  <!-- Main Content Area -->
  <main class="min-h-[70vh] text-sm">
    <h1>Vibrations and Electrical Enclosures</h1>
<p><em>With worked example of BFR MK12 high-voltage electrical enclosure</em></p>
<h2>Protecting the Boards: Modeling</h2>
<p>The main concern for PCBs with vibration is surface mounted devices shearing off with the board flexture and displacement.
Let Z be the displacement amplitude in inches, Steinberg&#39;s emprical formula for the allowable 3-sigma displacement is</p>
<pre><code>Z_allowable = 0.00022 B / (C h sqrtL)
</code></pre>
<p>Where<br>
<code>B</code> is the length parallel to the long edge of the component,<br>
<code>L</code> is the length of the component,<br> 
<code>H</code> is the board thickness,<br>
<code>C</code> is the package constant (0.75 &lt; C &lt; 2.25)</p>
<p>This can be taken as the deflection limit.</p>
<p>The displacement under operation can be estimated with Miles&#39; equation.
Let <code>G_in(f)</code> be the acceleration of the system at frequency <code>f</code>, and let <code>G_RMS</code> be the RMS frequency over the broadband random excitation.
Mile&#39;s equation claims:</p>
<pre><code>G_RMS = sqrt( 0.5 * pi * fn * Q * G_in(fn) )

Z_RMS = sqrt( Q * G_in(fn) / (32 * pi^3 * fn^3) )
or
Z_RMS = 9.81 * G_RMS / ( 2pi * fn )^2
</code></pre>
<p>Quick note on the intuition:
Strictly, G_RMS is the integral of G_in(fn) times the &quot;transmitability&quot; squared over the frequency range. 
However, for a lightly damped resonator like a panel, the transmittability is low for ranges outside of its passband (around fn)
Miles&#39; equation is an approximation of the integral evaluated around the pass band, where transmission ~ Q.</p>
<p><a href="https://www.vibrationdata.com/tutorials/Simmons_MilesEquation.pdf">Miles&#39; Equation Notes</a></p>
<p>The natural frequency of the board can be found by modeling the board as a simple plate of FR4.</p>
<p>We then take <code>Z_3sig = 3 * Z_RMS</code> then compare this with <code>Z_allowable</code>.</p>
<h2>Protecting the Boards: Designing</h2>
<p>Assuming the board is not in our design space, the parameter to change is mounting strategy.</p>
<p>Note the factors on <code>Z_RMS</code>: <code>Q^0.5</code>, <code>G_in(fn)^0.5</code>, and <code>fn^-1.5</code>.</p>
<p>What can we do to modify these factors? Intuitively, an idea would be to add dampeners on the fixture of the board, but how can we numerically model their effects?</p>
<p>If we consider the &quot;system&quot; to include these new mounts, we can qualitatively say the rigidity of the mount will affect fn,
specifically, <em>higher rigidity will cause higher fn</em>, decreasing <code>Z_RMS</code>.
Similarly, a higher damping ratio will reduce the Q factor, also helping decrease <code>Z_RMS</code>. However, finding these changes quantitatively is difficult.</p>
<p>Instead, if we consider the board to be one system, and the mounts its own system, on which the board system is fixed to, 
then we can analyze this in the perspective of the mounts changing <code>G_in(f)</code>, more specifically, <code>G_in(f) = H(f)^2 * G_in_0(f)</code> 
where <code>H(f)</code> is the transfer function of the mount and <code>G_in_0(f)</code> is the system input acceleration spectra.</p>
<p>So if the mounts are a low-pass system where the cutoff frequency <code>fc</code> is lower than <code>fn</code>, then <code>G_in(fn)</code> will be small and <code>Z_RMS</code> will decrease.</p>
<p>Upon inspection, we note that under the Miles&#39; assumption, we really only need the attenuation of the mount at <code>fn_board</code>. 
Still, identifying the exact attenuation at a specific frequency is not easy, but datasheets for elastomer materials often come with spring factor and damping factor, 
from which we can model the mount as a spring-mass-damper, and an attenuation can be found.</p>
<p>This can then be used to select the right elastomer to put under the mount.</p>
<h2>The Box</h2>
<h3>Initial remark, about boards</h3>
<p>If the internals are isolated from the enclosure itself, the enclosure could be rigidly bonded to the chassis and that would be fine.</p>
<p>To avoid the problem of making many elastomer mounts for each component, it is possible to make a mount for the enclosure as a whole to isolate it from the chassis,
from which mounting rigidly to the enclosure would not have a problem. This does involve though, finding the <em>minimum</em> natural frequency of all the relevant boards, and
designing off of that, and the mass of the whole enclousre. But, for sensibly-sized boards, this should not be a problem.</p>
<h3>The structures problem</h3>
<p>With the boards&#39; vibe concerns out of the way, we turn our attention to the structure.</p>
<p>The problem statement is to avoid excessive vibration at the operating frequencies. </p>
<p>&quot;Excessive&quot; vibration can be defined to be vibrational stress exceeding the endurance limit of the material.
Operating frequencies refers to general road vibration parameters, but more importantly engine or motor frequencies. 
In the case of our EV car, this frequency should be no more than 150Hz.</p>
<p>Since the relevant materials are usually pretty stiff, meaning high Q factor, we can reduce this to a natural frequency placement problem,
where we aim to place <code>fn</code> at at least 1.5x <code>f_in</code>.</p>
<p>The truest method would be to use FEM to find <code>fn</code>, however for simple geometries like flat panels, there are analytical ways to arrive at <code>fn</code>.</p>
<p>Relevant to BFR are:
fixed-fixed-fixed-fixed plate <a href="https://www.vibrationdata.com/tutorials/fixed_fixed_fixed_fixed_plate.pdf">ref</a>:</p>
<pre><code>fn = lambda / (2pi a^2) sqrt (D / rho)
# lambda is tabulated over a/b (see ref), approximatable with
lambda = -0.426 (a/b)^3 + 27.3 (a/b)^2 - 16.9 (a/b) + 26.1
</code></pre>
<p>fixed-free-free-free plate:</p>
<pre><code>fn &lt;= (0.583 / a^2) sqrt (D / (rho h))
</code></pre>
<p>fixed-free-fixed-free plate:</p>
<pre><code>fn = 0.5 pi sqrt( D/ (rho h) ) ( 1/a^2 + 1/b^2 )
</code></pre>
<p>where:</p>
<pre><code>D = E h^3 / (12 (1-v^2))
</code></pre>
<p>we can then solve for thickness <code>h</code> that passes our <code>fn</code> criterion.</p>
<p>A thorough compilation of vibration analysis for rectangular plates can be found on <a href="https://www.vibrationdata.com/">vibrationdata.com</a></p>
<h2>Worked Example: BFR Mk.12 HV Enclosure</h2>
<p>Below is the Mk.12 enclosure&#39;s general construction.</p>
<p><strong>Image</strong></p>
<p>The seams of the walls are welded together, but the joint between the bottom face and the walls are not, they are held rigid via screws onto bent tabs.
The lid is secured via bolts on each corner, however note the bent flanges.</p>
<p>The bottom plate is mandated to be 0.1&quot; thick per rules (since it is considered as the battery container),
our design scope are the four walls and the top lid.</p>
<p>The walls is best modeled as a fixed-fixed-fixed-free plate. The welded, 90-degree feature makes those edges stiff relative to the plate body,
and so we can consider these edges as &quot;fixed&quot;</p>
<p>The lid is best modeled as a fixed-fixed-fixed-fixed plate, for the same reason above.</p>
<p>The natural frequency <code>fn</code> of the walls and and lid can be trivially found through the results above.</p>
<p>Before we perform the calculation, we must first identify the operating vibration frequency distribution of the car.
Automotive vibrations can be referenced from <strong>ISO-16750-3</strong>, however these are for consumer, road-going cars, 
not necessarily single-seater race cars. Accelerometer data would be highly helpful here, though this is not available to me at the time of writing.</p>
<p>I will claim the highest frequency operation to be from the motor, which at its peak of 6000 RPM would mean 100Hz rotation.
To claim that the highest frequency produced by the motor is the frequency of is rotation is also suspicious.
In actuality, the EMRAX228 is a 18-coil axial flux motor, so strictly speaking, there should be a 1800Hz vibration from each step of the motor.
I am going to claim that this is insignificant, and that the mechanical vibration is caused by eccentricity and asymmetry in the construction, 
meaning the key frequency is the 100Hz vibration.</p>

  </main>

  <!-- Footer Section -->
  <footer>
    <hr/>
    <div class="text-sm text-zinc-500">
      <p>&copy; 2026 Shine Chang. All rights reserved.</p>
      <p>contact at shinec@g.ucla.edu</p>
    </div>
  </footer>

  <!-- External JavaScript linked at the bottom for optimized page load speed -->
  <script src="main.js"></script>
</body>
</html>

