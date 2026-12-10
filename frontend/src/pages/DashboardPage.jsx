import { useRef, useState } from 'react';
import CustomersTab from '../components/CustomersTab.jsx';
import MechanicsTab from '../components/MechanicsTab.jsx';
import RepairsTab from '../components/RepairsTab.jsx';
import VehiclesTab from '../components/VehiclesTab.jsx';

const TABS = [
  { id: 'repairs', label: 'Repairs', Panel: RepairsTab },
  { id: 'vehicles', label: 'Vehicles', Panel: VehiclesTab },
  { id: 'customers', label: 'Customers', Panel: CustomersTab },
  { id: 'mechanics', label: 'Mechanics', Panel: MechanicsTab },
];

// Keys that move between tabs, following the WAI-ARIA tabs pattern.
const KEY_TARGETS = {
  ArrowRight: (index) => (index + 1) % TABS.length,
  ArrowLeft: (index) => (index - 1 + TABS.length) % TABS.length,
  Home: () => 0,
  End: () => TABS.length - 1,
};

// The mechanic dashboard: four tabs, each panel loading its own data when opened.
export default function DashboardPage() {
  const [activeId, setActiveId] = useState(TABS[0].id);
  const tabRefs = useRef({});

  function handleKeyDown(event, index) {
    const target = KEY_TARGETS[event.key];
    if (!target) return;
    event.preventDefault();
    const next = TABS[target(index)];
    setActiveId(next.id);
    tabRefs.current[next.id]?.focus();
  }

  return (
    <section aria-labelledby="dashboard-heading">
      <h2 id="dashboard-heading">Mechanic dashboard</h2>
      <div role="tablist" aria-label="Dashboard sections">
        {TABS.map((tab, index) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[tab.id] = element;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveId(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {TABS.map(({ id, Panel }) => (
        <div
          key={id}
          role="tabpanel"
          id={`panel-${id}`}
          aria-labelledby={`tab-${id}`}
          hidden={id !== activeId}
        >
          {id === activeId && <Panel />}
        </div>
      ))}
    </section>
  );
}
