// This snippet is part of the existing icon closure. Its behavior is limited to the three review armaments.
    if (rc32Weapons.has(id)) {
      const card = size===44;
      const grid = card ? rc32CardGrid() : size<=25 ? 24 : size<=32 ? 32 : 96;
      return '<img class="rc3-icon" data-rc32-id="'+id+'"'+(card ? ' data-rc32-card' : '')+
        ' src="'+rc32File(id,grid)+'" alt="" width="'+size+'" height="'+size+'" decoding="async" draggable="false">';
    }
