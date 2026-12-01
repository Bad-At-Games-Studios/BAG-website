import { supabase } from "../../client/supabaseData";
import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";

const unavailable = () => ({
  error: { status: "NOT_CONFIGURED", error: "Website data is not configured" },
});
const result = ({ data, error }) =>
  error ? { error: { status: error.code, error: error.message } } : { data };

export const websiteApiSlice = createApi({
  reducerPath: "api",
  baseQuery: fakeBaseQuery(),
  endpoints: (builder) => ({
    getBagGames: builder.query({
      async queryFn() {
        if (!supabase) return unavailable();
        return result(await supabase.from("bagGames").select("*"));
      },
    }),
    getBagNews: builder.query({
      async queryFn() {
        if (!supabase) return unavailable();
        return result(
          await supabase
            .from("bagNews")
            .select("*")
            .order("created_at", { ascending: false }),
        );
      },
    }),
    getBagNewsById: builder.query({
      async queryFn(id) {
        if (!supabase) return unavailable();
        return result(
          await supabase.from("bagNews").select("*").eq("id", id).maybeSingle(),
        );
      },
    }),
    getBagMerch: builder.query({
      async queryFn() {
        if (!supabase) return unavailable();
        return result(
          await supabase
            .from("bagMerch")
            .select("*")
            .order("merchorder", { ascending: true })
            .order("created_at", { ascending: false }),
        );
      },
    }),
    getBagMerchBySlug: builder.query({
      async queryFn(slug) {
        if (!supabase) return unavailable();
        return result(
          await supabase
            .from("bagMerch")
            .select("*")
            .eq("merchslug", slug)
            .maybeSingle(),
        );
      },
    }),
  }),
});
export const {
  useGetBagGamesQuery,
  useGetBagNewsQuery,
  useGetBagNewsByIdQuery,
  useGetBagMerchQuery,
  useGetBagMerchBySlugQuery,
} = websiteApiSlice;
