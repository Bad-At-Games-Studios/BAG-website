import { supabase } from "../../client/supabaseData";
import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";

export const websiteApiSlice = createApi({
  reducerPath: "api",
  baseQuery: fakeBaseQuery(),

  endpoints: (builder) => ({
    getBagGames: builder.query({
      async queryFn() {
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
      queryFn: async () => {
        const { data, error } = await supabase
          .from("bagNews")
          .select("*")
          .order("created_at", { ascending: false });

        return error ? { error } : { data };
      },
    }),
    getBagNewsById: builder.query({
      queryFn: async (id) => {
        const { data, error } = await supabase
          .from("bagNews")
          .select("*")
          .eq("id", id)
          .maybeSingle();

        return error ? { error } : { data };
      },
    }),
    getBagMerch: builder.query({
      queryFn: async () => {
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
        const { data, error } = await supabase
          .from("bagMerch")
          .select("*")
          .eq("merchslug", slug)
          .maybeSingle();

        return error ? { error } : { data };
      },
    }),
  }),
});

export const {
  useGetBagGamesQuery,
  useGetBagNewsQuery,
  useGetBagMerchQuery,
  useGetBagNewsByIdQuery,
  useGetBagMerchBySlugQuery,
} = websiteApiSlice;
