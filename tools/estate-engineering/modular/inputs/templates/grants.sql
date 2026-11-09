 -- Copy only existing explicit controller EXECUTE grants/denials. No new broad role access.
 DECLARE grants_cursor CURSOR LOCAL FAST_FORWARD FOR
  SELECT p.name,dp.state FROM sys.database_permissions dp JOIN sys.database_principals p ON p.principal_id=dp.grantee_principal_id
  WHERE dp.class=1 AND dp.major_id=OBJECT_ID(N'analysis.objective_agent_step') AND dp.permission_name=N'EXECUTE' AND dp.state IN ('G','W','D');
 OPEN grants_cursor; FETCH NEXT FROM grants_cursor INTO @grantee,@grantState;
 WHILE @@FETCH_STATUS=0
 BEGIN
  SET @grantSql=CASE WHEN @grantState='D' THEN N'DENY' ELSE N'GRANT' END+N' EXECUTE ON OBJECT::analysis.objective_agent_step_typed_v1 TO '+QUOTENAME(@grantee)+CASE WHEN @grantState='W' THEN N' WITH GRANT OPTION' ELSE N'' END+N';';
  EXEC sys.sp_executesql @grantSql;
  FETCH NEXT FROM grants_cursor INTO @grantee,@grantState;
 END;
 CLOSE grants_cursor; DEALLOCATE grants_cursor;
