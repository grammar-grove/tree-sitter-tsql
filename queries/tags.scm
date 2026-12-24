; A delimited name is captured without its delimiters: the predicate drops the whole `id_`.

(create_table
  name: (object_name
    name: [(id_ (delimited_name) @name) (id_) @name])
  (#match? @name "^[^\\[\"]")) @definition.class

(create_view
  name: (object_name
    name: [(id_ (delimited_name) @name) (id_) @name])
  (#match? @name "^[^\\[\"]")) @definition.class

(create_procedure
  name: (object_name
    name: [(id_ (delimited_name) @name) (id_) @name])
  (#match? @name "^[^\\[\"]")) @definition.function

(create_function
  name: (object_name
    name: [(id_ (delimited_name) @name) (id_) @name])
  (#match? @name "^[^\\[\"]")) @definition.function

(create_table
  (table_element_list
    (column_definition
      name: [(id_ (delimited_name) @name) (id_) @name]
      (#match? @name "^[^\\[\"]")) @definition.field))

(references_clause
  table: (object_name
    name: [(id_ (delimited_name) @name) (id_) @name])
  (#match? @name "^[^\\[\"]")) @reference.class
