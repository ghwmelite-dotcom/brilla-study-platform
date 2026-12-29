-- Only canonicalise the four standard house labels; leave custom assignments intact.
UPDATE users SET house = 'house_' || lower(substr(trim(house),1,length(trim(house))-6))
WHERE lower(trim(house)) IN ('red house','blue house','green house','yellow house')
  AND EXISTS (SELECT 1 FROM houses h WHERE h.id='house_' || lower(substr(trim(users.house),1,length(trim(users.house))-6))
    AND lower(h.name)=lower(trim(users.house)) AND h.school_id IS NULL)
  AND NOT EXISTS (SELECT 1 FROM houses h WHERE h.id=users.house);
