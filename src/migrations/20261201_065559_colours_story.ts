import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "pages_blocks_meenakari_colours_chapters" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"local_name" varchar,
  	"english_name" varchar,
  	"anchor" varchar,
  	"live" boolean DEFAULT false,
  	"design_ref" varchar,
  	"background_hex" varchar,
  	"ink_hex" varchar,
  	"glow_hex" varchar,
  	"wash_hex" varchar,
  	"plaque_image_id" integer,
  	"sketch_image_id" integer,
  	"finished_image_id" integer,
  	"finished_phone_id" integer,
  	"sketch_phone_id" integer,
  	"bleed_image_id" integer,
  	"bleed_line" varchar,
  	"portrait_image_id" integer,
  	"pair_line" varchar,
  	"square_image_id" integer,
  	"large_image_id" integer,
  	"closing_line" varchar,
  	"credits" varchar,
  	"rights_cleared" boolean DEFAULT false
  );
  
  CREATE TABLE "pages_blocks_meenakari_colours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"ground_desktop_id" integer,
  	"default_anchor" varchar,
  	"motes" boolean DEFAULT false,
  	"block_name" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_meenakari_colours_chapters" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"local_name" varchar,
  	"english_name" varchar,
  	"anchor" varchar,
  	"live" boolean DEFAULT false,
  	"design_ref" varchar,
  	"background_hex" varchar,
  	"ink_hex" varchar,
  	"glow_hex" varchar,
  	"wash_hex" varchar,
  	"plaque_image_id" integer,
  	"sketch_image_id" integer,
  	"finished_image_id" integer,
  	"finished_phone_id" integer,
  	"sketch_phone_id" integer,
  	"bleed_image_id" integer,
  	"bleed_line" varchar,
  	"portrait_image_id" integer,
  	"pair_line" varchar,
  	"square_image_id" integer,
  	"large_image_id" integer,
  	"closing_line" varchar,
  	"credits" varchar,
  	"rights_cleared" boolean DEFAULT false,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_blocks_meenakari_colours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"ground_desktop_id" integer,
  	"default_anchor" varchar,
  	"motes" boolean DEFAULT false,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages_blocks_meenakari_colours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_plaque_imag_fe757d3d_fk" FOREIGN KEY ("plaque_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_sketch_imag_8f3cbbf5_fk" FOREIGN KEY ("sketch_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_finished_im_b6879fbb_fk" FOREIGN KEY ("finished_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_finished_ph_6adc6424_fk" FOREIGN KEY ("finished_phone_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_sketch_phon_ed3b7eaa_fk" FOREIGN KEY ("sketch_phone_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_bleed_image_cd2fe65d_fk" FOREIGN KEY ("bleed_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_portrait_im_99560a90_fk" FOREIGN KEY ("portrait_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_square_imag_0601dee0_fk" FOREIGN KEY ("square_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours_chapters" ADD CONSTRAINT "pages_blocks_meenakari_colours_chapters_large_image_1be7e014_fk" FOREIGN KEY ("large_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours" ADD CONSTRAINT "pages_blocks_meenakari_colours_ground_desktop_id_media_id_fk" FOREIGN KEY ("ground_desktop_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "pages_blocks_meenakari_colours" ADD CONSTRAINT "pages_blocks_meenakari_colours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v_blocks_meenakari_colours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_plaque_i_05092601_fk" FOREIGN KEY ("plaque_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_sketch_i_2c465301_fk" FOREIGN KEY ("sketch_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_finished_7254b337_fk" FOREIGN KEY ("finished_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_finished_8ae90ea0_fk" FOREIGN KEY ("finished_phone_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_sketch_p_c83b3466_fk" FOREIGN KEY ("sketch_phone_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_bleed_im_cc4023d1_fk" FOREIGN KEY ("bleed_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_portrait_e387e3b4_fk" FOREIGN KEY ("portrait_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_square_i_46e005dc_fk" FOREIGN KEY ("square_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours_chapters" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_chapters_large_im_21309f00_fk" FOREIGN KEY ("large_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_ground_desktop_id_media_id_fk" FOREIGN KEY ("ground_desktop_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v_blocks_meenakari_colours" ADD CONSTRAINT "_pages_v_blocks_meenakari_colours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_order_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("_order");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_parent_id_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_plaque_image_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("plaque_image_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_sketch_image_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("sketch_image_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_finished_image_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("finished_image_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_finished_phone_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("finished_phone_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_sketch_phone_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("sketch_phone_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_bleed_image_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("bleed_image_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_portrait_image_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("portrait_image_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_square_image_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("square_image_id");
  CREATE INDEX "pages_blocks_meenakari_colours_chapters_large_image_idx" ON "pages_blocks_meenakari_colours_chapters" USING btree ("large_image_id");
  CREATE INDEX "pages_blocks_meenakari_colours_order_idx" ON "pages_blocks_meenakari_colours" USING btree ("_order");
  CREATE INDEX "pages_blocks_meenakari_colours_parent_id_idx" ON "pages_blocks_meenakari_colours" USING btree ("_parent_id");
  CREATE INDEX "pages_blocks_meenakari_colours_path_idx" ON "pages_blocks_meenakari_colours" USING btree ("_path");
  CREATE INDEX "pages_blocks_meenakari_colours_ground_desktop_idx" ON "pages_blocks_meenakari_colours" USING btree ("ground_desktop_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_order_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_parent_id_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_plaque_image_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("plaque_image_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_sketch_image_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("sketch_image_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_finished_imag_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("finished_image_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_finished_phon_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("finished_phone_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_sketch_phone_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("sketch_phone_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_bleed_image_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("bleed_image_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_portrait_imag_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("portrait_image_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_square_image_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("square_image_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_chapters_large_image_idx" ON "_pages_v_blocks_meenakari_colours_chapters" USING btree ("large_image_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_order_idx" ON "_pages_v_blocks_meenakari_colours" USING btree ("_order");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_parent_id_idx" ON "_pages_v_blocks_meenakari_colours" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_path_idx" ON "_pages_v_blocks_meenakari_colours" USING btree ("_path");
  CREATE INDEX "_pages_v_blocks_meenakari_colours_ground_desktop_idx" ON "_pages_v_blocks_meenakari_colours" USING btree ("ground_desktop_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "pages_blocks_meenakari_colours_chapters" CASCADE;
  DROP TABLE "pages_blocks_meenakari_colours" CASCADE;
  DROP TABLE "_pages_v_blocks_meenakari_colours_chapters" CASCADE;
  DROP TABLE "_pages_v_blocks_meenakari_colours" CASCADE;`)
}
