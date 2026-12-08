<infra-diagram></infra-diagram>

## Jellyfin on a homelab

![Ubuntu](badges/ubuntu.svg)
![Tailscale](badges/tailscale.svg)
![Docker](badges/docker.svg)
![Jellyfin](badges/jellyfin.svg)


<img src="/mini/songs.png" alt="Jellyfin Dashboard" class="md-image">

---

A `Ubuntu server` mini pc running Jellyfin in a docker container:

- Thousands of `songs` from youtube
- Several `podcasts` downloaded using public rss feeds
- A few `books` from public archives

My phone and laptop connect to my homelab using `tailscale` tunneling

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
    max-width: 680px
  }
  infra-diagram {
    aspect-ratio: 4 / 3;
    max-width: 960px;
    margin-bottom: 1.5rem;
  }
</style>