(create_table
  name: (object_name
    name: (id_) @name)) @definition.class

(create_view
  name: (object_name
    name: (id_) @name)) @definition.class

(create_procedure
  name: (object_name
    name: (id_) @name)) @definition.function

(create_function
  name: (object_name
    name: (id_) @name)) @definition.function

(create_table
  (table_element_list
    (column_definition
      name: (id_) @name) @definition.field))

(references_clause
  table: (object_name
    name: (id_) @name)) @reference.class
