import type { Trip, TripItem, TripSaving } from "@/types";
import { createRows, patchRow, removeRow, type InputOf } from "./outbox";

export const createTripLocal = async (input: InputOf<Trip>) => (await createRows<Trip>("trip", [input]))[0];
export const updateTripLocal = (id: string, patch: Partial<InputOf<Trip>>) => patchRow<Trip>("trip", id, patch);
/** Isi trip gak perlu ditombstone satu-satu: semua query-nya lewat trip. */
export const deleteTripLocal = (id: string) => removeRow("trip", id);

export const createTripItemsLocal = (inputs: InputOf<TripItem>[]) => createRows<TripItem>("trip_item", inputs);
export const updateTripItemLocal = (id: string, patch: Partial<InputOf<TripItem>>) => patchRow<TripItem>("trip_item", id, patch);
export const deleteTripItemLocal = (id: string) => removeRow("trip_item", id);

export const addTripSavingLocal = (input: InputOf<TripSaving>) => createRows<TripSaving>("trip_saving", [input]);
export const deleteTripSavingLocal = (id: string) => removeRow("trip_saving", id);
