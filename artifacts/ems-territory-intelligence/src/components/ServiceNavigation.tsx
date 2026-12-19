import React, {createContext, useContext, useState} from 'react';
import {DEFAULT_DIRECTORY_SERVICE_FILTER as defaults, type DirectoryServiceFilter} from '../services/providerCatalog';

type Category = 'all' | 'ems' | 'fire';
type Selection = {
  category: Category;
  filter: DirectoryServiceFilter;
  metric: string;
  revision: number;
};

function useSelection(defaultCategory: Category) {
  const [selection, set] = useState<Selection>({
    category: defaultCategory, filter: defaults, metric: '', revision: 0,
  });
  const [previous, remember] = useState(defaultCategory);
  if (previous !== defaultCategory) {
    remember(defaultCategory);
    set({...selection, category: defaultCategory, metric: ''});
  }
  return {
    ...selection,
    setFilter: (filter: DirectoryServiceFilter) => set(s => ({...s, filter, metric: ''})),
    setCategory: (category: Category) => set(s => ({...s, category, metric: ''})),
    // A summary represents the full geography, independent of any previous tab.
    selectMetric: (metric: string, filter = defaults) =>
      set(s => ({category: 'all', filter, metric, revision: s.revision + 1})),
  };
}

const Context = createContext<ReturnType<typeof useSelection> | null>(null);
export function ServiceNavigation({category, children}: {category: Category; children: React.ReactNode}) {
  const value = useSelection(category);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useServiceNavigation(category: Category = 'all') {
  const local = useSelection(category);
  return useContext(Context) ?? local;
}
