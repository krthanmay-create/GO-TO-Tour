function showPage(id) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function goToPage1() { showPage("page1"); }
function goToPage2() { showPage("page2"); }
function goToPage3() { showPage("page3"); }

// --- Generate plan using backend
document.getElementById("tripForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const startDate = document.getElementById("tripDate").value;
  const vehicle = document.getElementById("vehicle").value;
  const days = parseInt(document.getElementById("tripDays").value, 10);

  // Optional: read destination from page1 search box
  const destination = document.getElementById("destinationInput")?.value?.trim() || "Your Destination";

  try {
    const res = await fetch("http://localhost:5000/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination, startDate, vehicle, days })
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || "Failed to generate plan");
    }

    const trip = await res.json();
    renderSchedule(trip);
    goToPage3();
  } catch (err) {
    alert(err.message);
    console.error(err);
  }
});

function renderSchedule(trip) {
  const el = document.getElementById("scheduleContainer");
  const header = `
    <p><b>Destination:</b> ${trip.destination}</p>
    <p><b>Trip Start Date:</b> ${trip.startDate}</p>
    <p><b>Vehicle:</b> ${trip.vehicle} (₹${trip.costPerDay}/day)</p>
    <p><b>Days:</b> ${trip.days}</p>
    <p><b>Total Cost:</b> ₹${trip.totalCost}</p>
    <h3>Day-wise Plan</h3>
  `;

  const list = trip.daily
    .map(d => `<li><b>${d.date}</b> — ${d.plan}<br><small>${d.notes}</small></li>`)
    .join("");

  el.innerHTML = header + `<ul style="text-align:left">${list}</ul>`;
}
