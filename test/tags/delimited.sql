CREATE TABLE [dbo].[audit log] (
--                  ^ definition.class
  [entry id] int NOT NULL,
-- ^ definition.field
  "note text" nvarchar(100),
-- ^ definition.field
  owner int REFERENCES "dbo"."app users" (id)
--                             ^ reference.class
)
GO
CREATE VIEW "open entries" AS SELECT 1
--           ^ definition.class
GO
CREATE PROCEDURE [purge -- old] @days int AS SELECT 1
--                ^ definition.function
