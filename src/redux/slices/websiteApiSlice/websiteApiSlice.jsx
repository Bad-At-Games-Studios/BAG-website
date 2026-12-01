import { supabase } from "../../client/supabaseData";
import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";

export const websiteApiSlice = createApi({
  reducerPath: "api",
  baseQuery: fakeBaseQuery(),

  endpoints: (builder) => ({
    getBagGames: builder.query({
      async queryFn() {
        if (!supabase) return { error: { message: "Website data is not configured" } };
        const { data, error } = await supabase.from("bagGames").select("*");

        if (error) {
          return {
            error: {
              status: error.code,
              error: error.message,
            },
          };
        }

        return {
          data,
        };
      },
    }),
    getBagNews: builder.query({
<<<<<<< Updated upstream
      async queryFn() {
        const { data, error } = await supabase.from("bagNews").select("*");
=======
      queryFn: async () => {
        if (!supabase) return { error: { message: "Website data is not configured" } };
        const { data, error } = await supabase
          .from("bagNews")
          .select("*")
          .order("created_at", { ascending: false });
>>>>>>> Stashed changes

        if (error) {
          return {
            error: {
              status: error.code,
              error: error.message,
            },
          };
        }

        return {
          data,
        };
      },
    }),
    getBagNewsById: builder.query({
<<<<<<< Updated upstream
      async queryFn(id) {
=======
      queryFn: async (id) => {
        if (!supabase) return { error: { message: "Website data is not configured" } };
>>>>>>> Stashed changes
        const { data, error } = await supabase
          .from("bagNews")
          .select("*")
          .eq("id", id)
          .single();

<<<<<<< Updated upstream
        if (error) {
          return {
            error: {
              status: error.code,
              error: error.message,
            },
          };
        }

        return { data };
=======
        return error ? { error } : { data };
      },
    }),
    getBagMerch: builder.query({
      queryFn: async () => {
        if (!supabase) return { error: { message: "Website data is not configured" } };
        const { data, error } = await supabase
          .from("bagMerch")
          .select("*")
          .order("merchorder", { ascending: true })
          .order("created_at", { ascending: false });

        return error ? { error } : { data };
      },
    }),
    getBagMerchBySlug: builder.query({
      queryFn: async (slug) => {
        if (!supabase) return { error: { message: "Website data is not configured" } };
        const { data, error } = await supabase
          .from("bagMerch")
          .select("*")
          .eq("merchslug", slug)
          .maybeSingle();

        return error ? { error } : { data };
>>>>>>> Stashed changes
      },
    }),
  }),
});

export const {
  useGetBagGamesQuery,
  useGetBagNewsQuery,
  useGetBagNewsByIdQuery,
} = websiteApiSlice;
