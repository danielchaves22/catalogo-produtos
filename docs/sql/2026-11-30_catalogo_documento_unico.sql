-- Catálogos sem documento podem coexistir para o mesmo superusuário.
UPDATE catalogo SET cpf_cnpj = NULL WHERE cpf_cnpj = '';

-- Instala a restrição já prevista no Prisma, inclusive em bases criadas pelo SQL.
-- Se houver documentos preenchidos duplicados, o ALTER falha e preserva os cadastros.
SET @ddl_documento_catalogo = IF(
  EXISTS (
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = 'catalogo' AND non_unique = 0
    GROUP BY index_name
    HAVING GROUP_CONCAT(column_name ORDER BY seq_in_index) IN ('super_user_id,cpf_cnpj', 'cpf_cnpj,super_user_id')
  ),
  'SELECT 1',
  'ALTER TABLE catalogo ADD UNIQUE INDEX uk_superuser_cpf_cnpj (super_user_id, cpf_cnpj)'
);
PREPARE stmt_documento_catalogo FROM @ddl_documento_catalogo;
EXECUTE stmt_documento_catalogo;
DEALLOCATE PREPARE stmt_documento_catalogo;
