## <a href="https://github.com/tonix401/pc-wake" target="_blank" rel="noopener noreferrer">Wake PC</a>

<div class="pictures">
<img src="/projects/tinynator/tinynator.webp" alt="The ESP32 taped to the back of my PC, showing 28.3C" class="md-image">
<img src="/projects/tinynator/diagram.webp" alt="The ESP32 wired to the motherboard's power button header" class="md-image">
</div>

---

An `ESP32` that presses my PC's power button over `Wi-Fi`:

- In case my agent jobs need more ⚡ POWER ⚡
- `/nonce`, `/wake`, `/check` and `/health` endpoints
- Can `wake up` my pc by shorting the same cables the power button is connected to
- The wiring is pretty scuffed tho lol

---

<a href="https://github.com/tonix401/pc-wake" target="_blank" rel="noopener noreferrer" class="learnmore">Check it out on GitHub</a>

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
  .pictures {
    display:flex;
    gap:1rem;
    align-items:flex-start;
  }
  /* each grows by its aspect ratio (width/height), so both come out the same height */
  .pictures .md-image {
    flex:1 1 0;
    min-width:0;
    max-width:none;
    max-height:none;
    height:auto;
  }
  .pictures .md-image:first-child { 
    flex-grow:0.734; 
  }
  .pictures .md-image:last-child { 
    flex-grow:1.761; 
  }
</style>