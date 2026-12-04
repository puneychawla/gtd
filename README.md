# Grand Theft Delivery: Bengaluru 🛵

A top-down, GTA-style open-world browser game about life as a **Flipkart Minutes** delivery rider in Bengaluru. The story is built around Flipkart's real headlines from early December 2026: the CEO change, the ESOP cash-out at ₹713.40, the delayed IPO, and the 10-minute delivery war with ~1,000 dark stores.

> Unofficial fan-made parody. Not affiliated with or endorsed by Flipkart, Walmart, Rockstar Games or any company mentioned. Rival brands (Blinkat, Zipto, Instamort) are fictional.

## Play
Plain HTML5 Canvas + JavaScript with no build step and no dependencies. Open `index.html`, or serve the folder:
```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Deploy on GitHub Pages
1. Create an empty repo on GitHub (e.g. `grand-theft-delivery`).
2. Push this folder:
   ```bash
   git remote add origin https://github.com/<you>/grand-theft-delivery.git
   git push -u origin main
   ```
3. Open the repo **Settings → Pages**, set **Source: Deploy from a branch**, choose **main / (root)**, and save.
4. After about a minute the game is live at `https://<you>.github.io/grand-theft-delivery/`.

## Features
- **Open city:** 98×98-tile procedural (seeded) Bengaluru with 16 districts, fake-3D buildings with rooftop water tanks, parks, lakes, potholes and zebra crossings.
- **Traffic:** drives on the left and turns at junctions. Vehicle types: cars, autos, scooters, bikes, Ekart vans, BMTC buses and police jeeps.
- **Vehicles:** you can take any of them. Drift physics, damage, smoke, fire and explosions.
- **Wanted system (1–5 ★):** police dispatch and chases, cops on foot with lathis, BUSTED / WASTED. Lose the cops by breaking line of sight, or respray at the Paint & Pray garage.
- **7 story missions:** First Shift · The 10-Minute War · The 1,000th Dark Store · ESOP Liquidity Event · Roadshow, Interrupted · Changing of the Guard · Big Billion Days.
- **Side activities:** repeatable delivery gigs with speed tips and a customer rating. Chai Points heal you.
- **Interface:** GPS route on the minimap and the road, full city map, a phone menu (missions, stats, real news with sources, controls), FLIP FM news ticker, day/night cycle with headlights and street lamps, a synth sound engine and touch controls.
- **Tutorial:** an interactive 10-step tutorial on first launch, which you can replay from the phone. Progress autosaves to localStorage.

## Controls
| Action | Key |
|---|---|
| Move / drive | WASD / Arrows |
| Sprint | Shift |
| Enter / exit vehicle | F |
| Punch (on foot) / handbrake (vehicle) | Space |
| Throw parcel | Q or mouse click |
| Interact (gigs, chai, garage, hospital) | E |
| Horn / police siren | H |
| Map | M |
| Phone / pause | P or Esc |
| Sound on/off | N |

## News sources
- [Walmart: Rohit Bhagat named Executive Chair & CEO of Flipkart Group](https://corporate.walmart.com/news/2026/12/rohit-bhagat-named-ceo-of-flipkart-group)
- [Business Standard: Flipkart names Rohit Bhagat executive chair, CEO](https://www.business-standard.com/companies/news/flipkart-rohit-bhagat-executive-chair-ceo-kalyan-krishnamurthy-126120300272_1.html)
- [Business Standard: special ESOP cash-out of 5–8% of vested options](https://www.business-standard.com/amp/companies/news/flipkart-board-approves-special-esop-cash-out-of-5-8-of-vested-options-126120401376_1.html)
- [Bloomberg: Walmart installs new CEO at Flipkart](https://www.bloomberg.com/news/articles/2026-12-03/walmart-installs-new-ceo-at-flipkart-in-india-control-push)
- [Outlook Business: Flipkart Minutes hits 1,000 stores amid deferred IPO](https://www.outlookbusiness.com/corporate/flipkart-minutes-hits-1000-stores-amid-deferred-ipo)
