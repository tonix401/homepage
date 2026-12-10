## <a href="https://github.com/tonix401/lidar" target="_blank" rel="noopener noreferrer">LiDAR Object Detection</a>

![TypeScript](ui/badges/typescript.svg)
![Bun](ui/badges/bun.svg)
![Three.js](ui/badges/threejs.svg)
![Claude](ui/badges/claude.svg)
![Git](ui/badges/git.svg)

<video width="100%" controls loop muted preload="none" poster="projects/lidar/thumbnail.webp">
  <source src="projects/lidar/demo.mp4" type="video/mp4">
  Your browser does not support the video tag.
</video>

---

Tools for `SICK MRS6224R` LiDARs, from the raw scans to tracked people:

- a `source server` that connects the sensors, records them and calibrates the rig
- `processing servers` that turn the scans into what their clients need
- a `three.js` viewer with 3D, 2D and range-image views, smoothing and filter presets
- every sensor processed in its own `Web Worker`, so the page keeps up with the scan rate
- several sensors at once: clock sync, automatic calibration and one fused picture

#### Object detection

<img src="/projects/lidar/person.webp" alt="A person in the point cloud, boxed and labelled #72 person, 3.5 m" class="md-image">

---

<a href="https://github.com/tonix401/lidar" target="_blank" rel="noopener noreferrer" class="learnmore">Check it out on GitHub</a>

<style>
  .learnmore {
    display:inline-block;
    padding:0.4rem 1.6rem 0.4rem 1.2rem;
    background:#343434;
    color:#fff;
    border-radius:4px 1em 1em 4px / 4px 50% 50% 4px;
    corner-shape:round bevel bevel round;
    text-decoration:none;
    font-weight:600;
  }
  .learnmore:hover{
    background: #434343;
  }
  .md-image {
    max-width: 680px;
    max-height:500px
  }
</style>
