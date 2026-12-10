import { createContext, useContext } from 'react';

// Shared by the tabbed editor and the "add property" wizard.
// api    = propertyApi(id) (or a create-only stub on the wizard's first step)
// wizard = { back, next, nextLabel, first } when sections render inside the wizard, else null
export const PropertyContext = createContext({ api: null, wizard: null });
export const usePropertyContext = () => useContext(PropertyContext);
