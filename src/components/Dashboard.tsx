import React, { useEffect, useState, useMemo, useCallback } from 'react';
import GraphView from './GraphView';
import TimelineView from './TimelineView';
import Filters from './Filters';
import DataSummary from './dataSummaryComponents/DataSummary';
import Footer from './Footer';
import { parseCSV, filterData, getUniqueSpecies, getUniqueStrains, getUniqueProvenances, parseCustomDate } from '../utils/dataUtils';
import { DataPoint } from '../types/DataPoint';
import { FilterState, readFilters, writeFilters } from '../utils/urlFilters';

const Dashboard: React.FC = () => {
  const [data, setData] = useState<DataPoint[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [initialDateRange, setInitialDateRange] = useState<[Date, Date] | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    dateRange: [new Date(0), new Date()],
    selectedSpecies: [],
    selectedStrains: [],
    selectedProvenances: []
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const parsedData = await parseCSV(`${import.meta.env.BASE_URL}fake_bird_data_switzerland_v2.csv`);
        setData(parsedData);
        
        if (parsedData.length > 0) {
          const dates = parsedData.map(item => parseCustomDate(item.timestamp)).filter(date => !isNaN(date.getTime()));
          const startDate = new Date(Math.min(...dates.map(Number)));
          const endDate = new Date(Math.max(...dates.map(Number)));
          
          setInitialDateRange(prev => prev ?? [startDate, endDate]);
          // Start from the shared/bookmarked view in the URL, if any
          setFilters(readFilters(window.location.search, [startDate, endDate]));
        } else {
          console.warn('No data found in the CSV file');
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        setError("Couldn't load the reports. Reload the page to try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const viewPath = initialDateRange
    ? window.location.pathname + writeFilters(filters, initialDateRange) + window.location.hash
    : null;

  // Keep the address bar in sync without adding history entries.
  useEffect(() => {
    if (viewPath !== null) window.history.replaceState(null, '', viewPath);
  }, [viewPath]);

  const filteredData = useMemo(() => {
    return filterData(
      data,
      filters.dateRange,
      filters.selectedSpecies,
      filters.selectedStrains,
      filters.selectedProvenances
    );
  }, [data, filters]);

  const timelineData = useMemo(() => {
    // Filter data with all filters except date range
    return filterData(
      data,
      initialDateRange || [new Date(0), new Date()],
      filters.selectedSpecies,
      filters.selectedStrains,
      filters.selectedProvenances
    );
  }, [data, initialDateRange, filters.selectedSpecies, filters.selectedStrains, filters.selectedProvenances]);

  const handleDateRangeChange = useCallback((newRange: [Date, Date]) => {
    setFilters(prev => ({ ...prev, dateRange: newRange }));
  }, []);

  const handleSpeciesChange = useCallback((species: string) => {
    setFilters(prev => ({
      ...prev,
      selectedSpecies: prev.selectedSpecies.includes(species)
        ? prev.selectedSpecies.filter(s => s !== species)
        : [...prev.selectedSpecies, species]
    }));
  }, []);

  const handleStrainChange = useCallback((strain: string) => {
    setFilters(prev => ({
      ...prev,
      selectedStrains: prev.selectedStrains.includes(strain)
        ? prev.selectedStrains.filter(s => s !== strain)
        : [...prev.selectedStrains, strain]
    }));
  }, []);

  const handleProvenanceChange = useCallback((provenance: string) => {
    setFilters(prev => ({
      ...prev,
      selectedProvenances: prev.selectedProvenances.includes(provenance)
        ? prev.selectedProvenances.filter(p => p !== provenance)
        : [...prev.selectedProvenances, provenance]
    }));
  }, []);

  // Unfiltered totals, so the summary can show "832 of 6,967"
  const allCases = useMemo(() => data.reduce((sum, p) => sum + p.H5N1 + p.H5N2 + p.H7N2 + p.H7N8, 0), [data]);
  const allSpecies = useMemo(() => getUniqueSpecies(data).length, [data]);

  const handleClearFilters = useCallback(() => {
    setFilters(prev => ({ ...prev, selectedSpecies: [], selectedStrains: [], selectedProvenances: [] }));
  }, []);

  // Centred in the space the dashboard will fill, so the page doesn't jump when data arrives
  if (loading) {
    return <div role="status" className="h-[calc(100vh-4rem)] grid place-items-center text-gray-300 motion-safe:animate-pulse">Loading reports…</div>;
  }

  if (error) {
    return <div role="alert" className="h-[calc(100vh-4rem)] grid place-items-center text-red-300">{error}</div>;
  }

  return (
    <div className="flex flex-col bg-gray-900 text-white xl:h-[calc(100vh-4rem)] xl:overflow-hidden">
      <div className="flex flex-1 flex-col gap-4 px-4 pb-4 xl:flex-row xl:overflow-hidden">
        <aside aria-label="Filters" className="bg-gray-800 rounded-lg xl:w-1/5 xl:overflow-y-auto">
          <Filters
            selectedSpecies={filters.selectedSpecies}
            uniqueSpecies={getUniqueSpecies(data)}
            selectedStrains={filters.selectedStrains}
            uniqueStrains={getUniqueStrains(data)}
            selectedProvenances={filters.selectedProvenances}
            uniqueProvenances={getUniqueProvenances(data)}
            onSpeciesChange={handleSpeciesChange}
            onStrainChange={handleStrainChange}
            onProvenanceChange={handleProvenanceChange}
            onClearFilters={handleClearFilters}
            viewPath={viewPath}
          />
        </aside>
        
        <main className="flex flex-col gap-4 min-w-0 xl:flex-1 xl:overflow-hidden">
          <section aria-labelledby="map-heading" className="h-[60vh] min-h-80 bg-gray-800 rounded-lg overflow-hidden xl:h-auto xl:min-h-0 xl:flex-1">
            <h2 id="map-heading" className="sr-only">Map of reports</h2>
            <GraphView data={filteredData} />
          </section>

          <div className="h-fit bg-gray-800 rounded-lg overflow-hidden">
            <TimelineView 
              data={timelineData}
              initialDateRange={initialDateRange || filters.dateRange}
              dateRange={filters.dateRange}
              onRangeChange={handleDateRangeChange} 
            />
          </div>
        </main>

        <aside aria-label="Summary" className="bg-gray-800 rounded-lg xl:w-1/3 xl:overflow-y-auto">
          <DataSummary
            filteredData={filteredData}
            dateRange={filters.dateRange}
            selectedStrains={filters.selectedStrains}
            allCases={allCases}
            allSpecies={allSpecies}
          />
        </aside>
      </div>

      <Footer
        dataLength={data.length}
        filteredDataLength={filteredData.length}
        dateRange={filters.dateRange}
        selectedSpecies={filters.selectedSpecies}
        selectedStrains={filters.selectedStrains}
        selectedProvenances={filters.selectedProvenances}
      />
    </div>
  );
};

export default Dashboard;
