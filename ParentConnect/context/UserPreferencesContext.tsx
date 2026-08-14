import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { api } from '../api/client';

import { useAuth } from './AuthContext';

import { DEFAULT_SEARCH_RADIUS_M, clampRadius } from '../constants/searchRadius';



const STORAGE_KEYS = {

  defaultLocation: 'pc_default_location',

  childrenAges: 'pc_children_ages',

  defaultSearchRadius: 'pc_default_search_radius',

};



interface UserPreferencesContextType {

  defaultLocation: string;

  childrenAges: string;

  defaultSearchRadius: number;

  isLoading: boolean;

  setDefaultLocation: (value: string) => Promise<void>;

  setChildrenAges: (value: string) => Promise<void>;

  setDefaultSearchRadius: (meters: number) => Promise<void>;

  saveFamilyPreferences: (location: string, ages: string, radiusMeters: number) => Promise<void>;

}



const UserPreferencesContext = createContext<UserPreferencesContextType>({

  defaultLocation: '',

  childrenAges: '',

  defaultSearchRadius: DEFAULT_SEARCH_RADIUS_M,

  isLoading: true,

  setDefaultLocation: async () => {},

  setChildrenAges: async () => {},

  setDefaultSearchRadius: async () => {},

  saveFamilyPreferences: async () => {},

});



export function UserPreferencesProvider({ children }: { children: React.ReactNode }) {

  const { user } = useAuth();

  const [defaultLocation, setDefaultLocationState] = useState('');

  const [childrenAges, setChildrenAgesState] = useState('');

  const [defaultSearchRadius, setDefaultSearchRadiusState] = useState(DEFAULT_SEARCH_RADIUS_M);

  const [isLoading, setIsLoading] = useState(true);



  const load = useCallback(async () => {

    try {

      const [loc, ages, radiusStr] = await Promise.all([

        AsyncStorage.getItem(STORAGE_KEYS.defaultLocation),

        AsyncStorage.getItem(STORAGE_KEYS.childrenAges),

        AsyncStorage.getItem(STORAGE_KEYS.defaultSearchRadius),

      ]);

      if (loc) setDefaultLocationState(loc);

      if (ages) setChildrenAgesState(ages);

      if (radiusStr) {

        const parsed = parseInt(radiusStr, 10);

        if (!Number.isNaN(parsed)) setDefaultSearchRadiusState(clampRadius(parsed));

      }



      if (user?.email) {

        try {

          const remote = await api.getUserSettings(user.email);

          if (remote?.default_location) setDefaultLocationState(remote.default_location);

          if (remote?.children_ages) setChildrenAgesState(remote.children_ages);

          if (remote?.default_search_radius) {

            setDefaultSearchRadiusState(clampRadius(Number(remote.default_search_radius)));

          }

        } catch {}

      }

    } finally {

      setIsLoading(false);

    }

  }, [user?.email]);



  useEffect(() => {

    load();

  }, [load]);



  const persist = async (location: string, ages: string, radius: number) => {

    await AsyncStorage.setItem(STORAGE_KEYS.defaultLocation, location);

    await AsyncStorage.setItem(STORAGE_KEYS.childrenAges, ages);

    await AsyncStorage.setItem(STORAGE_KEYS.defaultSearchRadius, String(radius));

    if (user?.email) {

      try {

        await api.updateUserSettings({

          user_id: user.email,

          default_location: location,

          children_ages: ages,

          default_search_radius: radius,

        });

      } catch {}

    }

  };



  const setDefaultLocation = async (value: string) => {

    setDefaultLocationState(value);

    await persist(value, childrenAges, defaultSearchRadius);

  };



  const setChildrenAges = async (value: string) => {

    setChildrenAgesState(value);

    await persist(defaultLocation, value, defaultSearchRadius);

  };



  const setDefaultSearchRadius = async (value: number) => {

    const next = clampRadius(value);

    setDefaultSearchRadiusState(next);

    await persist(defaultLocation, childrenAges, next);

  };



  const saveFamilyPreferences = async (location: string, ages: string, radiusMeters: number) => {

    const nextRadius = clampRadius(radiusMeters);

    setDefaultLocationState(location);

    setChildrenAgesState(ages);

    setDefaultSearchRadiusState(nextRadius);

    await persist(location, ages, nextRadius);

  };



  return (

    <UserPreferencesContext.Provider

      value={{

        defaultLocation,

        childrenAges,

        defaultSearchRadius,

        isLoading,

        setDefaultLocation,

        setChildrenAges,

        setDefaultSearchRadius,

        saveFamilyPreferences,

      }}

    >

      {children}

    </UserPreferencesContext.Provider>

  );

}



export const useUserPreferences = () => useContext(UserPreferencesContext);

